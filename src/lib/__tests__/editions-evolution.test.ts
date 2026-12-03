import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  CURATED_EDITION_LIST,
  MATERIAL_EDITION_PRESETS,
  computePerceptualDeltaE,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import { createRefractiveRippleSystem } from "@/editions/energy-ripple-shader";
import {
  EVOLUTION_STYLE_MODULES,
  EVOLUTION_TIMING_CONSTANTS,
  evaluateRewindFrame,
} from "@/editions/evolution-choreography";
import { resolveSoundProfileForEdition } from "@/lib/cinematic-audio";
import {
  evaluateTimepieceState,
  zonedWallClockToEpochMs,
} from "@/lib/timepiece-engine";

describe("Extensible 64-Edition Catalog & 6-Phase Evolution System", () => {
  it("provides at least 60 curated luxury material editions across distinct families", () => {
    expect(CURATED_EDITION_LIST.length).toBeGreaterThanOrEqual(64);
    const families = new Set(CURATED_EDITION_LIST.map((e) => e.family));
    expect(families.size).toBeGreaterThanOrEqual(12);
  });

  it("switches activeEdition at midnight on the 3rd and retains the evolved edition all month", () => {
    const dec2Late = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 2, hour: 23, minute: 59, second: 59 },
      "Asia/Manila"
    );
    const dec3Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const dec4AfterCelebration = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 4, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const jan3Midnight = zonedWallClockToEpochMs(
      { year: 2027, month: 1, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );

    expect(evaluateTimepieceState(dec2Late).activeEdition.key).toBe("2026-11");

    const onDec3 = evaluateTimepieceState(dec3Midnight);
    expect(onDec3.mode).toBe("celebration");
    expect(onDec3.activeEdition.key).toBe("2026-12");
    expect(onDec3.previousEdition.key).toBe("2026-11");

    const onDec4 = evaluateTimepieceState(dec4AfterCelebration);
    expect(onDec4.mode).toBe("normal");
    expect(onDec4.activeEdition.key).toBe("2026-12");

    const onJan3 = evaluateTimepieceState(jan3Midnight);
    expect(onJan3.mode).toBe("celebration");
    expect(onJan3.activeEdition.key).toBe("2027-01");
    expect(onJan3.previousEdition.key).toBe("2026-12");
  });

  it("assigns Sovereign Crystal Anniversary editions on October 3 and remains distinct across years", () => {
    const oct2026 = resolveEditionForYearMonth(2026, 10);
    const oct2027 = resolveEditionForYearMonth(2027, 10);
    const oct2035 = resolveEditionForYearMonth(2035, 10);

    expect(oct2026.hasInnerSovereignRing).toBe(true);
    expect(oct2026.evolutionStyle).toBe("diamond-crystallization");
    expect(oct2027.hasInnerSovereignRing).toBe(true);
    expect(oct2035.hasInnerSovereignRing).toBe(true);
    expect(oct2026.primaryMaterial.color).not.toBe(oct2027.primaryMaterial.color);
  });

  it("generates deterministic, perceptually distinct editions well beyond the 64 curated presets without wrapping", () => {
    const m1 = resolveEditionForYearMonth(2034, 4);
    const m2 = resolveEditionForYearMonth(2034, 5);
    const mNextYear = resolveEditionForYearMonth(2035, 4);

    // Deterministic across calls
    expect(resolveEditionForYearMonth(2034, 4).primaryMaterial.color).toBe(
      m1.primaryMaterial.color
    );

    // Perceptual color distance guarantees consecutive & year-over-year distinctness
    expect(
      computePerceptualDeltaE(m1.primaryMaterial.color, m2.primaryMaterial.color)
    ).toBeGreaterThanOrEqual(16);
    expect(
      computePerceptualDeltaE(
        m1.primaryMaterial.color,
        mNextYear.primaryMaterial.color
      )
    ).toBeGreaterThanOrEqual(16);
  });

  it("enforces strictly monotonic zero-hesitation forward progression, exact 2π closure, and seamless rewind across all 15 styles", () => {
    const modules = Object.values(EVOLUTION_STYLE_MODULES);
    expect(modules.length).toBe(15);

    for (const mod of modules) {
      let prevYaw = -1;
      let prevWave = -1;

      // Sample 200 fine steps to mathematically guarantee zero mid-shot reversals or steps
      for (let i = 0; i <= 200; i++) {
        const t = i / 200;
        const f = mod.evaluateFrame(t);
        expect(f.extraGroupYaw).toBeGreaterThanOrEqual(prevYaw - 1e-7);
        expect(f.shaderWaveProgress).toBeGreaterThanOrEqual(prevWave - 1e-7);
        prevYaw = f.extraGroupYaw;
        prevWave = f.shaderWaveProgress;
      }

      const preImpact = mod.evaluateFrame(EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM - 0.03);
      const atImpact = mod.evaluateFrame(EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM + 0.02);
      const midWave = mod.evaluateFrame(0.6);
      const finalRevealWindow = mod.evaluateFrame(0.87);
      const done = mod.evaluateFrame(1.0);

      expect(preImpact.cameraShakeIntensity).toBeGreaterThan(0.05);
      expect(preImpact.shaderWaveProgress).toBe(0);
      expect(preImpact.cameraImpactImpulse).toBe(0);
      expect(atImpact.impactPulse).toBeGreaterThan(0);
      expect(atImpact.cameraImpactImpulse).toBeGreaterThan(0.15);
      expect(atImpact.rippleLightIntensity).toBeGreaterThan(0.5);
      expect(atImpact.shockwaveProgress).toBeGreaterThanOrEqual(0);
      expect(midWave.shaderWaveProgress).toBeGreaterThan(0.2);
      expect(midWave.shaderWaveProgress).toBeLessThan(0.95);

      // Phase 5 unobstructed Final Reveal window (between RESOLVE_NORM=0.79 and REVEAL_READY_NORM=0.95)
      // Ripple & wave fully resolved, upgraded material cleanly visible before Celebration Modal enters
      expect(finalRevealWindow.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(finalRevealWindow.shockwaveProgress).toBe(-1);
      expect(finalRevealWindow.rippleLightIntensity).toBeCloseTo(0, 5);
      expect(finalRevealWindow.revealSweep).toBeGreaterThan(0);

      // Exact full 360° (2π) closure guarantees zero reverse-spin snap on ambient handoff
      expect(done.extraGroupYaw).toBeCloseTo(Math.PI * 2, 5);
      expect(done.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(done.ringSeparationZ).toBeCloseTo(0, 5);
      expect(done.cameraShakeIntensity).toBe(0);
      expect(done.cameraImpactImpulse).toBe(0);
      expect(done.rippleLightIntensity).toBe(0);
    }

    // Verify continuous rewind cleanly reaches wave=0 without dead holds
    const rwStart = evaluateRewindFrame(0.0);
    const rwMid = evaluateRewindFrame(0.5);
    const rwEnd = evaluateRewindFrame(1.0);
    expect(rwStart.shaderWaveProgress).toBeCloseTo(1, 3);
    expect(rwMid.shaderWaveProgress).toBeLessThan(0.7);
    expect(rwEnd.shaderWaveProgress).toBeCloseTo(0, 3);
    expect(rwEnd.extraGroupYaw).toBeCloseTo(0, 5);
  });

  it("maps each material family to its dedicated modular sound profile", () => {
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["brushed-titanium"]).id).toBe("titanium");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["liquid-silver"]).id).toBe("liquid-metal");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["emerald-chrome"]).id).toBe("crystal");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["obsidian-chrome"]).id).toBe("obsidian");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["iridescent-chrome"]).id).toBe("iridescent");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["diamond-crystal"]).id).toBe("anniversary");
  });

  it("constructs a true multi-layered 3D volumetric ripple synchronized to the active edition palette", () => {
    const titanium = MATERIAL_EDITION_PRESETS["brushed-titanium"];
    const emerald = MATERIAL_EDITION_PRESETS["emerald-chrome"];
    const ripple = createRefractiveRippleSystem(titanium);

    expect(ripple.group.visible).toBe(false);
    // 5 3D child assemblies: BackSide shell, Core Orb, Secondary 3D Torus Pivot, Primary 3D Torus Pivot, FrontSide shell
    expect(ripple.group.children.length).toBe(5);

    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.4, 0));
    ripple.setEditionPalette(emerald);
    ripple.update(0.35, 0.45, 2.5, quat);

    expect(ripple.group.visible).toBe(true);
    expect(ripple.group.quaternion.angleTo(quat)).toBeLessThan(1e-4);

    // Collect every ShaderMaterial across all 3D layers and verify emerald hue sync + non-zero thickness/opacity
    const materials: THREE.ShaderMaterial[] = [];
    ripple.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.ShaderMaterial) {
        materials.push(obj.material);
      }
    });
    expect(materials.length).toBe(7);

    const hsl = { h: 0, s: 0, l: 0 };
    for (const mat of materials) {
      const primaryCol = mat.uniforms.uPrimaryColor.value as THREE.Color;
      primaryCol.getHSL(hsl);
      // Emerald green hue (~0.33 - 0.50 in HSL) with real saturation preserved (not washed to white)
      expect(hsl.h).toBeGreaterThan(0.3);
      expect(hsl.h).toBeLessThan(0.55);
      expect(hsl.s).toBeGreaterThan(0.25);

      if (mat.uniforms.uTubeDepth) {
        expect(mat.uniforms.uTubeDepth.value).toBeGreaterThan(0.2);
        expect(mat.uniforms.uTubeWidth.value).toBeGreaterThan(0.25);
      }
    }

    ripple.reset();
    expect(ripple.group.visible).toBe(false);
    ripple.dispose();
  });
});
