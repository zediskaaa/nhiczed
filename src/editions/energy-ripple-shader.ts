import * as THREE from "three";
import type { SculptureEdition } from "@/editions/types";

export interface BackgroundRippleHandle {
  /** Single 2-triangle background mesh rendered at far depth (z = 0.9999) strictly behind the 3D rings. */
  mesh: THREE.Mesh;
  /** Synchronizes the ripple's studio-lit optical palette to the newly revealed edition. */
  setEditionPalette: (edition: SculptureEdition) => void;
  /** Updates viewport aspect ratio so waves stay perfectly circular on desktop & portrait mobile. */
  setAspect: (aspect: number) => void;
  /** Updates animation uniforms (zero heap allocations, zero extra render passes). */
  update: (
    shockwaveProgress: number,
    rippleStrength: number,
    timeSec: number,
    originNdcX?: number,
    originNdcY?: number
  ) => void;
  reset: () => void;
  dispose: () => void;
}

interface RipplePalette {
  primary: THREE.Color;
  accent: THREE.Color;
  bright: THREE.Color;
}

/**
 * Derives a restrained, hue-faithful studio light palette from the newly revealed
 * SculptureEdition so the background environmental wave matches the theme cleanly.
 */
function deriveBackgroundRipplePalette(edition: SculptureEdition): RipplePalette {
  const hsl = { h: 0, s: 0, l: 0 };

  const primary = new THREE.Color(edition.primaryMaterial.color);
  primary.getHSL(hsl);
  primary.setHSL(
    hsl.h,
    hsl.s > 0.05 ? Math.min(0.86, hsl.s * 1.1) : hsl.s,
    THREE.MathUtils.clamp(hsl.l, 0.36, 0.64)
  );

  const accent = new THREE.Color(edition.evolutionEdgeColor);
  accent.getHSL(hsl);
  accent.setHSL(
    hsl.h,
    hsl.s > 0.05 ? Math.min(0.84, hsl.s * 1.06) : hsl.s,
    THREE.MathUtils.clamp(hsl.l, 0.56, 0.78)
  );

  const bright = new THREE.Color(edition.impactColor);
  bright.lerp(accent, 0.28);
  bright.getHSL(hsl);
  bright.setHSL(hsl.h, hsl.s * 0.82, THREE.MathUtils.clamp(hsl.l, 0.78, 0.94));

  return { primary, accent, bright };
}

/**
 * Places the 2-triangle environmental quad strictly at NDC z = 0.9999 (the very back of the
 * 3D depth buffer) so GPU Early-Z testing guarantees the solid 3D rings, shadows, and particles
 * ALWAYS stay 100% in front of the ripple with zero extra render passes and zero lag.
 */
const BACKGROUND_RIPPLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const BACKGROUND_RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uProgress;
  uniform float uStrength;
  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uOriginUv;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBrightColor;

  varying vec2 vUv;

  void main() {
    if (uStrength <= 0.002) discard;

    float p = clamp(uProgress, 0.0, 1.0);

    // Isotropic circular coordinates scaled cleanly for both desktop widescreen & portrait mobile
    vec2 delta = vUv - uOriginUv;
    vec2 radialScale = uAspect >= 1.0
      ? vec2(uAspect, 1.0)
      : vec2(1.0, 1.0 / max(0.25, uAspect));
    vec2 radialPos = delta * radialScale;
    float dist = length(radialPos);
    if (dist > 0.86) discard;

    vec2 dir = dist > 0.0001 ? radialPos / dist : vec2(1.0, 0.0);
    float angle = dist > 0.0001 ? atan(dir.y, dir.x) : 0.0;

    // Subtle organic atmospheric flow (clean optical pressure shimmer, zero wrinkles)
    float flow =
      0.5 +
      0.3 * sin(angle * 3.0 - uTime * 1.6 + dist * 4.0) +
      0.2 * cos(angle * 5.0 + uTime * 1.2 - dist * 3.0);

    // --- Wave 1: Primary Clean Environmental Optical Pressure Wave ---
    float exp1 = 1.0 - pow(max(0.0001, 1.0 - p), 2.35);
    float r1 = 0.14 + exp1 * 0.64;
    float w1 = 0.044 + exp1 * 0.026;
    float env1 = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.44, 0.99, p));

    float d1 = dist - r1;
    // Asymmetric acoustic/optical profile: sharp bright outer front + silky compressed inner wake
    float w1Asym = d1 > 0.0 ? w1 * 0.48 : w1 * 1.45;
    float q1 = d1 / max(0.004, w1Asym);
    float q1Rim = (d1 - w1 * 0.08) / max(0.003, w1 * 0.22);
    float band1 = exp(-(q1 * q1)) * env1;
    float crispRim1 = exp(-(q1Rim * q1Rim)) * env1;

    // --- Wave 2: Restrained Slower Secondary Harmonic Echo ---
    float p2 = clamp((p - 0.16) / 0.84, 0.0, 1.0);
    float exp2 = 1.0 - (1.0 - p2) * (1.0 - p2);
    float r2 = 0.11 + exp2 * 0.48;
    float w2 = 0.032 + exp2 * 0.018;
    float env2 = smoothstep(0.0, 0.12, p2) * (1.0 - smoothstep(0.40, 0.96, p2)) * 0.48;

    float d2 = dist - r2;
    float w2Asym = d2 > 0.0 ? w2 * 0.52 : w2 * 1.4;
    float q2 = d2 / max(0.004, w2Asym);
    float q2Rim = (d2 - w2 * 0.06) / max(0.003, w2 * 0.24);
    float band2 = exp(-(q2 * q2)) * env2;
    float crispRim2 = exp(-(q2Rim * q2Rim)) * env2;

    // Subtle compressed studio haze gently glowing between Wave 2 and Wave 1
    float interWave =
      smoothstep(r2 - 0.04, r2 + 0.05, dist) *
      (1.0 - smoothstep(r1 - 0.02, r1 + 0.04, dist)) *
      env1 *
      (0.45 + 0.55 * flow);

    // Directional studio softbox lighting response (matches top-left key & lower-right rim light)
    float keyArc = 0.50 + 0.50 * max(0.0, dot(dir, normalize(vec2(-0.56, 0.68))));
    float rimArc = 0.34 * max(0.0, dot(dir, normalize(vec2(0.74, -0.34))));
    float studioShade = (keyArc + rimArc) * (0.86 + 0.14 * flow);

    // Smooth outer viewport dissipation so waves never clip abruptly at edges
    float outerFade = 1.0 - smoothstep(0.56, 0.84, dist);

    // Compose restrained luxury atmospheric light wave strictly in background space
    vec3 col =
      uPrimaryColor * ((band1 * 0.52 + band2 * 0.36 + interWave * 0.14) * studioShade) +
      mix(uAccentColor, uBrightColor, 0.55) * ((crispRim1 * 0.82 + crispRim2 * 0.48) * studioShade);

    col *= outerFade * uStrength;

    float peak = max(max(col.r, col.g), col.b);
    if (peak < 0.002) discard;

    gl_FragColor = vec4(col, clamp(peak, 0.0, 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    // Keep premultiplied-valid alpha (R,G,B <= A) over transparent studio backdrop
    float srgbPeak = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b);
    gl_FragColor.a = clamp(srgbPeak * 1.25, 0.0, 0.92);
  }
`;

/**
 * Creates a zero-lag, single-pass background environmental ripple mesh strictly locked
 * behind the 3D sculpture via hardware Early-Z depth testing (z = 0.9999, renderOrder = -100).
 */
export function createBackgroundRipple(
  initialEdition: SculptureEdition
): BackgroundRippleHandle {
  const palette = deriveBackgroundRipplePalette(initialEdition);

  const uniforms = {
    uProgress: { value: 0 },
    uStrength: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uOriginUv: { value: new THREE.Vector2(0.5, 0.5) },
    uPrimaryColor: { value: palette.primary.clone() },
    uAccentColor: { value: palette.accent.clone() },
    uBrightColor: { value: palette.bright.clone() },
  };

  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: BACKGROUND_RIPPLE_VERTEX_SHADER,
    fragmentShader: BACKGROUND_RIPPLE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    toneMapped: true,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  // Renders BEFORE transparent shadows & particles, and strictly BEHIND opaque rings via z = 0.9999 Early-Z!
  mesh.renderOrder = -100;
  mesh.visible = false;

  const setEditionPalette = (edition: SculptureEdition) => {
    const next = deriveBackgroundRipplePalette(edition);
    uniforms.uPrimaryColor.value.copy(next.primary);
    uniforms.uAccentColor.value.copy(next.accent);
    uniforms.uBrightColor.value.copy(next.bright);
  };

  const setAspect = (aspect: number) => {
    uniforms.uAspect.value = Math.max(0.2, aspect);
  };

  const update = (
    shockwaveProgress: number,
    rippleStrength: number,
    timeSec: number,
    originNdcX = 0,
    originNdcY = 0
  ) => {
    const active =
      shockwaveProgress >= 0 && shockwaveProgress <= 1 && rippleStrength > 0.002;
    mesh.visible = active;
    if (!active) {
      uniforms.uStrength.value = 0;
      return;
    }

    uniforms.uProgress.value = Math.max(0, Math.min(1, shockwaveProgress));
    uniforms.uStrength.value = Math.max(0, Math.min(1.4, rippleStrength));
    uniforms.uTime.value = timeSec;
    uniforms.uOriginUv.value.set(
      THREE.MathUtils.clamp(originNdcX * 0.5 + 0.5, 0.2, 0.8),
      THREE.MathUtils.clamp(originNdcY * 0.5 + 0.5, 0.2, 0.8)
    );
  };

  const reset = () => {
    uniforms.uProgress.value = 0;
    uniforms.uStrength.value = 0;
    mesh.visible = false;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return {
    mesh,
    setEditionPalette,
    setAspect,
    update,
    reset,
    dispose,
  };
}
