import * as THREE from "three";
import type { SculptureEdition } from "@/editions/types";

export interface RefractiveRippleHandle {
  group: THREE.Group;
  setEditionPalette: (edition: SculptureEdition) => void;
  update: (
    rippleProgress: number,
    impactPulse: number,
    timeSec: number,
    sculptureQuat: THREE.Quaternion
  ) => void;
  reset: () => void;
  dispose: () => void;
}

function liftColorForEnergy(hex: string, minLuma = 0.52): THREE.Color {
  const c = new THREE.Color(hex);
  const luma = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  if (luma < minLuma) {
    const boost = (minLuma - luma) / Math.max(0.08, 1 - luma);
    c.lerp(new THREE.Color(0xeaf0f5), boost * 0.82);
  }
  return c;
}

const RIPPLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uProgress;
  uniform float uImpactPulse;
  uniform float uTime;
  uniform float uDispersion;
  uniform float uIntensity;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBrightColor;

  varying vec2 vUv;
  varying vec3 vLocalPos;

  float smoothCaustic(vec2 p, float angle, float t) {
    float c1 = sin(angle * 7.0 + t * 2.6 + length(p) * 9.0);
    float c2 = cos(angle * 11.0 - t * 1.9 - length(p) * 13.0);
    float c3 = sin(angle * 4.0 - t * 1.2 + (p.x - p.y) * 5.0);
    return 0.5 + 0.5 * (c1 * 0.45 + c2 * 0.35 + c3 * 0.2);
  }

  // Evaluates one layered organic wavefront at normalized radius r [0..1]
  float evalWaveBand(float r, float radiusTarget, float width, float causticMod) {
    float dist = r - radiusTarget;
    float warped = dist + (causticMod - 0.5) * width * 0.42;
    // Asymmetric leading edge: crisp bright outer lip + silky inner refractive tail
    float w = warped > 0.0 ? width * 0.52 : width * 1.35;
    return exp(-pow(warped / max(0.004, w), 2.0));
  }

  void main() {
    if (uProgress <= 0.001 && uImpactPulse <= 0.001) {
      discard;
    }

    // Centered circular coordinates in [-1..1]
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r >= 0.99) discard;

    float angle = atan(centered.y, centered.x);
    float caustic = smoothCaustic(centered, angle, uTime);
    float causticFine = smoothCaustic(centered * 1.8, angle + 1.1, uTime * 1.4);

    // Master temporal envelope (clean ignition, lush expansion, silky dissipation)
    float fadeIn = smoothstep(0.0, 0.08, uProgress);
    float fadeOut = 1.0 - smoothstep(0.58, 1.0, uProgress);
    float env = fadeIn * fadeOut;

    // Gentle non-linear expansion deceleration (fast burst from sculpture core, graceful drift outward)
    float expFast = 1.0 - pow(1.0 - clamp(uProgress, 0.0, 1.0), 2.35);
    float expMid  = 1.0 - pow(1.0 - clamp((uProgress - 0.07) / 0.93, 0.0, 1.0), 2.05);
    float expSlow = 1.0 - pow(1.0 - clamp((uProgress - 0.16) / 0.84, 0.0, 1.0), 1.8);

    float rWave1 = 0.14 + expFast * 0.82;
    float rWave2 = 0.11 + expMid  * 0.68;
    float rWave3 = 0.08 + expSlow * 0.54;

    // Controlled chromatic dispersion along leading wavefront (subtle refractive prism rim)
    float disp = uDispersion * (1.0 - uProgress * 0.55);
    float w1R = evalWaveBand(r + disp, rWave1, 0.042 + expFast * 0.025, caustic);
    float w1G = evalWaveBand(r,        rWave1, 0.040 + expFast * 0.024, caustic);
    float w1B = evalWaveBand(r - disp, rWave1, 0.042 + expFast * 0.025, caustic);
    vec3 wave1Col = vec3(w1R, w1G, w1B) * mix(uAccentColor, uBrightColor, 0.65);

    // Secondary textured refractive plasma wave (carries the edition's core metallic hue)
    float w2 = evalWaveBand(r, rWave2, 0.068 + expMid * 0.032, causticFine);
    float w2Shading = 0.62 + 0.38 * caustic;
    vec3 wave2Col = uPrimaryColor * (w2 * w2Shading * 0.72);

    // Third delicate trailing harmonic filament wave
    float w3 = evalWaveBand(r, rWave3, 0.024 + expSlow * 0.015, causticFine);
    vec3 wave3Col = uAccentColor * (w3 * (0.45 + 0.55 * causticFine) * 0.42);

    // Soft volumetric inner refraction field between Wave 2 and Wave 1
    float betweenWaves = smoothstep(rWave2 - 0.06, rWave2 + 0.04, r) * (1.0 - smoothstep(rWave1 - 0.02, rWave1 + 0.04, r));
    vec3 refractiveWash = uPrimaryColor * (betweenWaves * caustic * 0.14 * env);

    // Origin core illumination pulse inside the hollow heart of the rings at Transformation Impact
    float coreGlow = exp(-r * r * 11.5) * uImpactPulse * (0.72 + 0.28 * caustic);
    vec3 coreCol = mix(uAccentColor, uBrightColor, 0.58) * coreGlow * 0.68;

    // Outer quad safety mask so boundaries are 100% invisible
    float edgeMask = 1.0 - smoothstep(0.74, 0.98, r);

    vec3 totalColor = ((wave1Col * 0.78 + wave2Col + wave3Col + refractiveWash) * env + coreCol) * uIntensity;
    totalColor *= edgeMask;

    float alpha = clamp(max(max(totalColor.r, totalColor.g), totalColor.b) * 1.15, 0.0, 0.92);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(totalColor, alpha);
  }
`;

/**
 * Creates a dual-plane 3D volumetric refractive energy ripple system centered directly
 * inside the sculpture so the intertwined titanium rings slice organically through the
 * expanding wavefronts with real 3D depth occlusion and edition-synchronized colors.
 */
export function createRefractiveRippleSystem(
  initialEdition: SculptureEdition
): RefractiveRippleHandle {
  const group = new THREE.Group();
  group.visible = false;

  const uniforms = {
    uProgress: { value: 0 },
    uImpactPulse: { value: 0 },
    uTime: { value: 0 },
    uDispersion: { value: 0.012 },
    uIntensity: { value: 1.0 },
    uPrimaryColor: { value: liftColorForEnergy(initialEdition.primaryMaterial.color, 0.5) },
    uAccentColor: { value: liftColorForEnergy(initialEdition.evolutionEdgeColor, 0.68) },
    uBrightColor: { value: liftColorForEnergy(initialEdition.impactColor, 0.86) },
  };

  const primaryGeo = new THREE.PlaneGeometry(11.4, 11.4, 1, 1);
  const primaryMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RIPPLE_VERTEX_SHADER,
    fragmentShader: RIPPLE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Main energy plane tilted organically in 3D depth across the heart of the rings
  const primaryPlane = new THREE.Mesh(primaryGeo, primaryMat);
  primaryPlane.rotation.x = THREE.MathUtils.degToRad(26);
  primaryPlane.rotation.y = THREE.MathUtils.degToRad(-12);

  // Subtle cross-angled secondary echo plane with its own lagged progress (zero pop-in)
  const secondaryUniforms = {
    ...uniforms,
    uProgress: { value: 0 },
    uImpactPulse: { value: 0 },
    uDispersion: { value: 0.008 },
    uIntensity: { value: 0.56 },
  };
  const secondaryMat = new THREE.ShaderMaterial({
    uniforms: secondaryUniforms,
    vertexShader: RIPPLE_VERTEX_SHADER,
    fragmentShader: RIPPLE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const secondaryPlane = new THREE.Mesh(primaryGeo, secondaryMat);
  secondaryPlane.scale.setScalar(0.84);
  secondaryPlane.rotation.x = THREE.MathUtils.degToRad(-38);
  secondaryPlane.rotation.y = THREE.MathUtils.degToRad(18);

  group.add(primaryPlane);
  group.add(secondaryPlane);

  const setEditionPalette = (edition: SculptureEdition) => {
    uniforms.uPrimaryColor.value.copy(
      liftColorForEnergy(edition.primaryMaterial.color, 0.5)
    );
    uniforms.uAccentColor.value.copy(
      liftColorForEnergy(edition.evolutionEdgeColor, 0.68)
    );
    uniforms.uBrightColor.value.copy(
      liftColorForEnergy(edition.impactColor, 0.86)
    );
    // Slightly higher chromatic prism dispersion for crystal, diamond & iridescent editions
    const highDisp =
      edition.hasInnerSovereignRing ||
      edition.primaryMaterial.iridescence > 0.35;
    uniforms.uDispersion.value = highDisp ? 0.017 : 0.01;
    secondaryUniforms.uDispersion.value = highDisp ? 0.011 : 0.006;
  };

  const update = (
    rippleProgress: number,
    impactPulse: number,
    timeSec: number,
    sculptureQuat: THREE.Quaternion
  ) => {
    const active = rippleProgress >= 0 || impactPulse > 0.002;
    group.visible = active;
    if (!active) return;

    const clampedProgress = Math.max(0, Math.min(1, rippleProgress));
    const clampedImpact = Math.max(0, impactPulse);
    uniforms.uProgress.value = clampedProgress;
    uniforms.uImpactPulse.value = clampedImpact;
    uniforms.uTime.value = timeSec;

    // Lagged secondary plane blooms smoothly from 0% without any visibility pop
    const echoProgress = Math.max(0, Math.min(1, (clampedProgress - 0.045) / 0.955));
    secondaryUniforms.uProgress.value = echoProgress;
    secondaryUniforms.uImpactPulse.value = clampedImpact * 0.48;

    // Partially couple ripple perspective gently to the sculpture's 3D tilt so it feels emitted by the rings
    group.quaternion.slerp(sculptureQuat, 0.08);
  };

  const reset = () => {
    uniforms.uProgress.value = 0;
    uniforms.uImpactPulse.value = 0;
    secondaryUniforms.uProgress.value = 0;
    secondaryUniforms.uImpactPulse.value = 0;
    group.visible = false;
  };

  const dispose = () => {
    primaryGeo.dispose();
    primaryMat.dispose();
    secondaryMat.dispose();
  };

  return {
    group,
    setEditionPalette,
    update,
    reset,
    dispose,
  };
}
