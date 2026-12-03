import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  AdaptiveQualityMonitor,
  computeOptimalPixelRatio,
  computeResponsiveHeroCameraZ,
  resolveQualityProfile,
  type WebGLCapabilityReport,
} from "@/lib/webgl-compat";

function makeCaps(
  overrides: Partial<WebGLCapabilityReport> = {}
): WebGLCapabilityReport {
  return {
    maxTextureSize: 16384,
    maxRenderbufferSize: 16384,
    maxTextureImageUnits: 16,
    maxFragmentUniformVectors: 1024,
    maxSamples: 4,
    supportsHighpFragment: true,
    supportsHalfFloatRT: true,
    supportsFloatLinear: true,
    isSoftwareRenderer: false,
    unmaskedRenderer: "Apple GPU",
    isReducedContext: false,
    hardwareConcurrency: 4,
    deviceMemoryGb: null, // Safari omits navigator.deviceMemory
    ...overrides,
  };
}

describe("WebGL capability-based quality adaptation (zero OS bias)", () => {
  it("assigns HIGH quality to capable Apple Silicon iPad/iPhone Metal GPUs", () => {
    const profile = resolveQualityProfile(makeCaps());
    expect(profile.tier).toBe("high");
    expect(profile.useHdrPmrem).toBe(true);
    expect(profile.shadowMapType).toBe(THREE.PCFSoftShadowMap);
    expect(profile.shadowMapSize).toBe(1024);
    expect(profile.contactShadowResolution).toBe(384);
    expect(profile.outerCurveSegments).toBe(240);
    expect(profile.enableClearcoat).toBe(true);
    expect(profile.enableIridescence).toBe(true);
  });

  it("assigns BALANCED quality to moderately constrained hardware without removing PBR luxury", () => {
    const profile = resolveQualityProfile(
      makeCaps({ isReducedContext: true, deviceMemoryGb: 2 })
    );
    expect(profile.tier).toBe("balanced");
    expect(profile.shadowMapType).toBe(THREE.PCFSoftShadowMap);
    expect(profile.enableClearcoat).toBe(true);
    expect(profile.enableIridescence).toBe(true);
    expect(profile.outerCurveSegments).toBeGreaterThanOrEqual(180);
  });

  it("assigns COMPATIBILITY quality when HalfFloat cubemap RTT is genuinely unavailable and compensates lighting", () => {
    const profile = resolveQualityProfile(
      makeCaps({ supportsHalfFloatRT: false })
    );
    expect(profile.tier).toBe("compatibility");
    expect(profile.useHdrPmrem).toBe(false);
    expect(profile.directLightCompensation).toBeGreaterThan(1.2);
    expect(profile.enableClearcoat).toBe(true);
    expect(profile.outerCurveSegments).toBeGreaterThanOrEqual(144);
  });

  it("assigns COMPATIBILITY quality to software WebGL renderers", () => {
    const profile = resolveQualityProfile(
      makeCaps({
        unmaskedRenderer: "Google SwiftShader",
        isSoftwareRenderer: true,
      })
    );
    expect(profile.tier).toBe("compatibility");
  });

  it("budgets Retina DPR smoothly for 3x iPhone and 12.9-inch iPad Pro without OOM", () => {
    const highProfile = resolveQualityProfile(makeCaps());

    const iphoneDpr = computeOptimalPixelRatio(393, 852, 3, highProfile);
    expect(iphoneDpr).toBeCloseTo(2.0, 2);

    const ipadProDpr = computeOptimalPixelRatio(1024, 1366, 2, highProfile);
    expect(ipadProDpr).toBeGreaterThan(1.75);
    expect(ipadProDpr).toBeLessThanOrEqual(2.0);
    expect(1024 * ipadProDpr * 1366 * ipadProDpr).toBeLessThanOrEqual(
      highProfile.maxCanvasPixels + 100
    );
  });

  it("computes smooth analytical camera framing across iPhone, iPad Portrait/Landscape, and Desktop", () => {
    const desktopZ = computeResponsiveHeroCameraZ(1920 / 1080, 1080);
    const ipadLandscapeZ = computeResponsiveHeroCameraZ(1180 / 740, 740);
    const ipadPortraitZ = computeResponsiveHeroCameraZ(820 / 1080, 1080);
    const iphonePortraitZ = computeResponsiveHeroCameraZ(390 / 780, 780);
    const iphoneLandscapeZ = computeResponsiveHeroCameraZ(844 / 390, 390);

    expect(desktopZ).toBeCloseTo(7.55, 2);
    expect(ipadLandscapeZ).toBeCloseTo(7.55, 2);
    expect(ipadPortraitZ).toBeGreaterThan(9.5);
    expect(ipadPortraitZ).toBeLessThan(11.8);
    expect(iphonePortraitZ).toBeGreaterThan(13.0);
    expect(iphonePortraitZ).toBeLessThanOrEqual(14.6);
    expect(iphoneLandscapeZ).toBeGreaterThan(7.8);

    // Smooth monotonic framing with zero sudden cliff jumps across Split View aspects
    let prev = computeResponsiveHeroCameraZ(0.5, 900);
    for (let a = 0.55; a <= 1.5; a += 0.05) {
      const next = computeResponsiveHeroCameraZ(a, 900);
      expect(next).toBeLessThanOrEqual(prev + 0.01);
      expect(prev - next).toBeLessThan(1.4);
      prev = next;
    }
  });

  it("adapts quality gradually only on sustained low FPS and ignores single-frame spikes", () => {
    const monitor = new AdaptiveQualityMonitor("high");

    // 4 seconds at healthy 60fps + 2 single-frame GC spikes -> stays HIGH
    for (let i = 0; i < 240; i++) {
      const dt = i === 160 || i === 200 ? 0.08 : 1 / 60;
      expect(monitor.sample(dt)).toBeNull();
    }
    expect(monitor.currentTier).toBe("high");

    // Sustained ~28 fps for 4 seconds -> steps smoothly down to BALANCED
    let downgradedTo: string | null = null;
    for (let i = 0; i < 120; i++) {
      const res = monitor.sample(1 / 28);
      if (res) downgradedTo = res;
    }
    expect(downgradedTo).toBe("balanced");
    expect(monitor.currentTier).toBe("balanced");
  });

  it("contains zero Apple Metal GLSL ES 3.00 NaN pow() traps across all custom shaders", () => {
    const shaderFiles = [
      "src/editions/pbr-evolution-shader.ts",
      "src/editions/energy-ripple-shader.ts",
      "src/lib/ring-contact-shadow.ts",
      "src/components/blueprint/BlueprintRingCanvas.tsx",
      "src/components/three/SculptureWebGL1Fallback.tsx",
    ];

    for (const relPath of shaderFiles) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
      // Guard against pow(signedDifference, 2.0) and pow(max(0.0, ...), k) which can NaN on Apple Metal
      expect(src, `${relPath} should not use pow(max(0.0, ...))`).not.toMatch(
        /pow\(\s*max\(\s*0\.0\s*,/
      );
      expect(
        src,
        `${relPath} should not pass signed subtractions into pow(..., 2.0)`
      ).not.toMatch(/pow\([^)]*-\s*[^)]*,\s*2\.0\s*\)/);
    }
  });
});
