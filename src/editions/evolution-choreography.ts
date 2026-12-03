import type { EvolutionStyleId } from "@/editions/types";

export type EvolutionPhaseName =
  | "idle"
  | "rewind"
  | "anticipation"
  | "awakening" // Phase 1
  | "energy-accumulation" // Phase 2
  | "material-breakdown" // Phase 3
  | "evolution-reconstruction" // Phase 4
  | "transformation-impact" // Phase 5
  | "final-reveal"; // Phase 6

export interface EvolutionFrameKinematics {
  phase: EvolutionPhaseName;
  overallProgress: number;
  /** Phase 1 surrounding studio dim factor [0 = normal, 1 = deepest anticipation dim]. */
  environmentDim: number;
  /** Phase 1 subsurface awakening shimmer [0..1]. */
  awakeningEnergy: number;
  /** Phase 2 localized curved seam energy buildup [0..1]. */
  accumulationEnergy: number;
  /** Phase 3 breakdown/fracture/dissolution intensity [0..1]. */
  breakdownIntensity: number;
  /** Phase 3-4 material wave propagation progress [0 = previous edition, 1 = new edition]. */
  shaderWaveProgress: number;
  /** Phase 3-4 vertex surface morphing amplitude [0..1]. */
  morphIntensity: number;
  /** Orbital metallic ember / shard particle visibility & energy [0..1]. */
  particleActivity: number;
  /** Phase 5 impact light burst & material flash [0..1]. */
  impactPulse: number;
  /** Phase 5 expanding 3D shockwave ring progress [0..1] (-1 when inactive). */
  shockwaveProgress: number;
  /** Controlled cinematic camera shake intensity [0..1] (strictly isolated to camera layer). */
  cameraShakeIntensity: number;
  /** Phase 6 final craftsmanship specular highlight sweep [-1..1.6]. */
  revealSweep: number;
  /** Collision-safe Z-separation between Ring A and Ring B during physical evolution. */
  ringSeparationZ: number;
  /** Sculpture scale breathing multiplier. */
  sculptureScaleMultiplier: number;
  /** Coordinated cinematic group yaw & pitch offsets (radians). */
  extraGroupYaw: number;
  extraGroupPitch: number;
  /** Collision-safe counter-tilt delta for Ring A & Ring B. */
  ringTiltDelta: number;
  /** Camera dolly Z offset. */
  cameraDollyOffsetZ: number;
  /** Studio light boost multiplier. */
  lightBoost: number;
  /** Third sovereign inner ring reveal factor [0..1]. */
  innerRingReveal: number;
}

export interface EvolutionStyleModule {
  id: EvolutionStyleId;
  shaderStyleIndex: number;
  label: string;
  particleStyle: "embers" | "crystals" | "magnetic" | "dust";
  evaluateFrame: (tNorm: number) => EvolutionFrameKinematics;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function bellCurve(start: number, peak: number, end: number, x: number): number {
  if (x <= start || x >= end) return 0;
  if (x < peak) return smootherstep(start, peak, x);
  return 1 - smootherstep(peak, end, x);
}

function resolveSixPhaseName(t: number): EvolutionPhaseName {
  if (t <= 0 || t >= 1) return "idle";
  if (t < 0.14) return "awakening";
  if (t < 0.34) return "energy-accumulation";
  if (t < 0.54) return "material-breakdown";
  if (t < 0.78) return "evolution-reconstruction";
  if (t < 0.88) return "transformation-impact";
  return "final-reveal";
}

interface SixPhaseTuning {
  yawSpan: number;
  pitchPeak: number;
  separationPeak: number;
  tiltPeak: number;
  scalePeak: number;
  morphPeak: number;
  shakePeak: number;
  particlePeak: number;
}

function buildSixPhaseKinematics(
  tNorm: number,
  tuning: SixPhaseTuning
): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const phase = resolveSixPhaseName(t);

  // Phase 1: Awakening (0.00 -> 0.14)
  const environmentDim = bellCurve(0.0, 0.24, 0.76, t) * 0.62;
  const awakeningEnergy = bellCurve(0.0, 0.14, 0.36, t);

  // Phase 2: Energy Accumulation (0.14 -> 0.34)
  const accumulationEnergy = bellCurve(0.12, 0.34, 0.62, t);

  // Phase 3: Material Breakdown (0.34 -> 0.54)
  const breakdownIntensity = bellCurve(0.28, 0.46, 0.68, t);

  // Phase 4: Evolution & Reconstruction (0.36 -> 0.80)
  const shaderWaveProgress = smootherstep(0.34, 0.8, t);

  // Phase 5: Transformation Impact (0.78 -> 0.88)
  const impactPulse = bellCurve(0.76, 0.805, 0.9, t);
  const shockwaveProgress =
    t >= 0.78 && t <= 0.96 ? smoothstep(0.78, 0.95, t) : -1;

  // Controlled camera-only shake: gentle tension in Phase 2-3 + crisp damped impact beat in Phase 5
  const preTremor = bellCurve(0.24, 0.46, 0.66, t) * 0.22 * tuning.shakePeak;
  const impactShake =
    t >= 0.78 && t <= 0.89
      ? Math.exp(-(t - 0.78) * 32) * tuning.shakePeak
      : 0;
  const cameraShakeIntensity = Math.min(1, preTremor + impactShake);

  // Phase 6: Final Reveal (0.86 -> 1.00)
  const revealLocal = smoothstep(0.85, 0.99, t);
  const revealSweep = t >= 0.84 ? -0.55 + revealLocal * 2.2 : -1;

  // Coordinated collision-safe physical expansion during Phases 3-4, locking crisp at Impact (0.80)
  const physicalEnvelope = bellCurve(0.26, 0.54, 0.82, t);
  const particleActivity =
    bellCurve(0.24, 0.52, 0.89, t) * tuning.particlePeak + impactPulse * 0.35;

  const extraGroupYaw = smootherstep(0.08, 0.88, t) * tuning.yawSpan;
  const extraGroupPitch =
    Math.sin(t * Math.PI * 2) * physicalEnvelope * tuning.pitchPeak;

  const cameraDollyOffsetZ =
    physicalEnvelope * 0.52 -
    impactPulse * 0.28 +
    bellCurve(0.86, 0.93, 1.0, t) * -0.22;

  const lightBoost =
    1 -
    environmentDim * 0.22 +
    accumulationEnergy * 0.24 +
    physicalEnvelope * 0.28 +
    impactPulse * 0.92 +
    bellCurve(0.88, 0.94, 1.0, t) * 0.24;

  return {
    phase,
    overallProgress: t,
    environmentDim,
    awakeningEnergy,
    accumulationEnergy,
    breakdownIntensity,
    shaderWaveProgress,
    morphIntensity: physicalEnvelope * tuning.morphPeak,
    particleActivity: Math.min(1, particleActivity),
    impactPulse,
    shockwaveProgress,
    cameraShakeIntensity,
    revealSweep,
    ringSeparationZ: physicalEnvelope * tuning.separationPeak,
    sculptureScaleMultiplier:
      1 + physicalEnvelope * tuning.scalePeak + impactPulse * 0.024,
    extraGroupYaw,
    extraGroupPitch,
    ringTiltDelta: physicalEnvelope * tuning.tiltPeak,
    cameraDollyOffsetZ,
    lightBoost: Math.max(0.72, lightBoost),
    innerRingReveal: smootherstep(0.42, 0.81, t),
  };
}

/**
 * Refined Reverse-Evolution Rewind Choreography for `Celebrate Again`.
 * Smoothly rewinds the current month's material back into the previous month's exact edition,
 * followed by a quiet anticipation hold before the full 6-phase forward replay begins.
 */
export function evaluateRewindFrame(
  tNorm: number,
  isAnticipationHold: boolean
): EvolutionFrameKinematics {
  if (isAnticipationHold) {
    const t = Math.min(1, Math.max(0, tNorm));
    return {
      ...IDLE_EVOLUTION_FRAME,
      phase: "anticipation",
      overallProgress: t,
      environmentDim: 0.22 + t * 0.16,
      awakeningEnergy: t * 0.45,
      shaderWaveProgress: 0, // Strictly holds the previous edition visibly
      cameraDollyOffsetZ: 0.22 * (1 - t * 0.35),
      lightBoost: 0.96 + t * 0.08,
      innerRingReveal: 0,
    };
  }

  const t = Math.min(1, Math.max(0, tNorm));
  const reverseWave = 1 - smootherstep(0.06, 0.92, t);
  const envelope = bellCurve(0.05, 0.48, 0.95, t);

  return {
    phase: "rewind",
    overallProgress: t,
    environmentDim: envelope * 0.32,
    awakeningEnergy: envelope * 0.35,
    accumulationEnergy: envelope * 0.48,
    breakdownIntensity: envelope * 0.32,
    shaderWaveProgress: reverseWave,
    morphIntensity: envelope * 0.35,
    particleActivity: envelope * 0.45,
    impactPulse: 0,
    shockwaveProgress: -1,
    cameraShakeIntensity: 0,
    revealSweep: -1,
    ringSeparationZ: envelope * 0.24,
    sculptureScaleMultiplier: 1 - envelope * 0.03,
    extraGroupYaw: -smootherstep(0, 1, t) * 0.42,
    extraGroupPitch: -envelope * 0.08,
    ringTiltDelta: -envelope * 0.1,
    cameraDollyOffsetZ: envelope * 0.32,
    lightBoost: 1 + envelope * 0.15,
    innerRingReveal: reverseWave,
  };
}

/**
 * Extensible Library of 15 Unique Modular Evolution Styles
 */
export const EVOLUTION_STYLE_MODULES: Record<
  EvolutionStyleId,
  EvolutionStyleModule
> = {
  "liquid-metal-reconstruction": {
    id: "liquid-metal-reconstruction",
    shaderStyleIndex: 0,
    label: "Liquid Metal Reconstruction",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.72,
        pitchPeak: 0.18,
        separationPeak: 0.36,
        tiltPeak: 0.16,
        scalePeak: 0.055,
        morphPeak: 0.85,
        shakePeak: 0.65,
        particlePeak: 0.72,
      }),
  },
  "crystal-formation": {
    id: "crystal-formation",
    shaderStyleIndex: 1,
    label: "Crystal Formation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.62,
        pitchPeak: 0.22,
        separationPeak: 0.44,
        tiltPeak: 0.2,
        scalePeak: 0.068,
        morphPeak: 1.0,
        shakePeak: 0.78,
        particlePeak: 0.88,
      }),
  },
  "obsidian-fracture": {
    id: "obsidian-fracture",
    shaderStyleIndex: 2,
    label: "Obsidian Fracture",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.66,
        pitchPeak: -0.2,
        separationPeak: 0.48,
        tiltPeak: -0.22,
        scalePeak: 0.065,
        morphPeak: 0.95,
        shakePeak: 0.92,
        particlePeak: 0.9,
      }),
  },
  "metallic-forging": {
    id: "metallic-forging",
    shaderStyleIndex: 3,
    label: "Metallic Forging",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.78,
        pitchPeak: 0.16,
        separationPeak: 0.34,
        tiltPeak: 0.18,
        scalePeak: 0.052,
        morphPeak: 0.75,
        shakePeak: 0.88,
        particlePeak: 0.92,
      }),
  },
  "diamond-crystallization": {
    id: "diamond-crystallization",
    shaderStyleIndex: 4,
    label: "Diamond Crystallization (Sovereign)",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI,
        pitchPeak: 0.24,
        separationPeak: 0.56,
        tiltPeak: 0.24,
        scalePeak: 0.085,
        morphPeak: 1.0,
        shakePeak: 0.95,
        particlePeak: 1.0,
      }),
  },
  "molecular-reassembly": {
    id: "molecular-reassembly",
    shaderStyleIndex: 5,
    label: "Molecular Reassembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.82,
        pitchPeak: 0.15,
        separationPeak: 0.46,
        tiltPeak: 0.22,
        scalePeak: 0.072,
        morphPeak: 1.05,
        shakePeak: 0.62,
        particlePeak: 0.95,
      }),
  },
  "thermal-oxidation": {
    id: "thermal-oxidation",
    shaderStyleIndex: 6,
    label: "Thermal Oxidation",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.7,
        pitchPeak: -0.15,
        separationPeak: 0.28,
        tiltPeak: 0.13,
        scalePeak: 0.045,
        morphPeak: 0.55,
        shakePeak: 0.6,
        particlePeak: 0.68,
      }),
  },
  "energy-infusion": {
    id: "energy-infusion",
    shaderStyleIndex: 7,
    label: "Energy Infusion",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.88,
        pitchPeak: 0.2,
        separationPeak: 0.42,
        tiltPeak: 0.19,
        scalePeak: 0.068,
        morphPeak: 0.82,
        shakePeak: 0.84,
        particlePeak: 0.9,
      }),
  },
  "surface-material-shedding": {
    id: "surface-material-shedding",
    shaderStyleIndex: 8,
    label: "Surface Material Shedding",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.64,
        pitchPeak: -0.18,
        separationPeak: 0.38,
        tiltPeak: -0.17,
        scalePeak: 0.056,
        morphPeak: 0.78,
        shakePeak: 0.72,
        particlePeak: 0.86,
      }),
  },
  "magnetic-fragment-reconstruction": {
    id: "magnetic-fragment-reconstruction",
    shaderStyleIndex: 9,
    label: "Magnetic Fragment Reconstruction",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.92,
        pitchPeak: 0.19,
        separationPeak: 0.52,
        tiltPeak: 0.23,
        scalePeak: 0.074,
        morphPeak: 0.92,
        shakePeak: 0.82,
        particlePeak: 0.96,
      }),
  },
  "precision-mechanical-assembly": {
    id: "precision-mechanical-assembly",
    shaderStyleIndex: 10,
    label: "Precision Mechanical Assembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI,
        pitchPeak: 0.17,
        separationPeak: 0.5,
        tiltPeak: 0.25,
        scalePeak: 0.06,
        morphPeak: 0.62,
        shakePeak: 0.76,
        particlePeak: 0.62,
      }),
  },
  "iridescent-phase-transformation": {
    id: "iridescent-phase-transformation",
    shaderStyleIndex: 11,
    label: "Iridescent Phase Transformation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.86,
        pitchPeak: 0.16,
        separationPeak: 0.34,
        tiltPeak: 0.16,
        scalePeak: 0.054,
        morphPeak: 0.7,
        shakePeak: 0.64,
        particlePeak: 0.78,
      }),
  },
  "metallic-fluid-solidification": {
    id: "metallic-fluid-solidification",
    shaderStyleIndex: 12,
    label: "Metallic Fluid Solidification",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.74,
        pitchPeak: 0.15,
        separationPeak: 0.32,
        tiltPeak: 0.15,
        scalePeak: 0.058,
        morphPeak: 0.88,
        shakePeak: 0.7,
        particlePeak: 0.74,
      }),
  },
  "light-driven-reconstruction": {
    id: "light-driven-reconstruction",
    shaderStyleIndex: 13,
    label: "Light-Driven Material Reconstruction",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.68,
        pitchPeak: 0.14,
        separationPeak: 0.3,
        tiltPeak: 0.14,
        scalePeak: 0.048,
        morphPeak: 0.58,
        shakePeak: 0.58,
        particlePeak: 0.7,
      }),
  },
  "controlled-geometric-morphing": {
    id: "controlled-geometric-morphing",
    shaderStyleIndex: 14,
    label: "Controlled Geometric Morphing",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildSixPhaseKinematics(t, {
        yawSpan: Math.PI * 0.84,
        pitchPeak: 0.21,
        separationPeak: 0.45,
        tiltPeak: 0.21,
        scalePeak: 0.066,
        morphPeak: 1.0,
        shakePeak: 0.74,
        particlePeak: 0.8,
      }),
  },
};

export const IDLE_EVOLUTION_FRAME: EvolutionFrameKinematics = {
  phase: "idle",
  overallProgress: 1,
  environmentDim: 0,
  awakeningEnergy: 0,
  accumulationEnergy: 0,
  breakdownIntensity: 0,
  shaderWaveProgress: 1,
  morphIntensity: 0,
  particleActivity: 0,
  impactPulse: 0,
  shockwaveProgress: -1,
  cameraShakeIntensity: 0,
  revealSweep: -1,
  ringSeparationZ: 0,
  sculptureScaleMultiplier: 1,
  extraGroupYaw: 0,
  extraGroupPitch: 0,
  ringTiltDelta: 0,
  cameraDollyOffsetZ: 0,
  lightBoost: 1,
  innerRingReveal: 1,
};
