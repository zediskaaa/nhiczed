import type { EvolutionStyleId } from "@/editions/types";

export type EvolutionPhaseName =
  | "idle"
  | "rewind"
  | "anticipation"
  | "awakening" // Phase 1: 0.0 - 1.5s
  | "energy-accumulation" // Phase 2: 1.5 - 3.0s (progressive pre-evolution camera shake)
  | "transformation-impact" // Phase 3: 3.0 - 3.5s (controlled impact & wave ignition)
  | "continuous-evolution" // Phase 4: 3.5 - 6.0s (seamless material flow & recovery)
  | "final-settlement"; // Phase 5: 6.0 - 7.0s (highlight sweep & smooth return to poise)

export interface EvolutionFrameKinematics {
  phase: EvolutionPhaseName;
  overallProgress: number;
  environmentDim: number;
  awakeningEnergy: number;
  accumulationEnergy: number;
  shaderWaveProgress: number;
  morphIntensity: number;
  particleActivity: number;
  impactPulse: number;
  shockwaveProgress: number;
  /** Smooth noise-based camera vibration (builds BEFORE evolution, peaks at impact, decays smoothly). */
  cameraShakeIntensity: number;
  revealSweep: number;
  ringSeparationZ: number;
  sculptureScaleMultiplier: number;
  /** Guaranteed to return smoothly to 0 by t = 0.96 so exiting evolution NEVER snaps! */
  extraGroupYaw: number;
  extraGroupPitch: number;
  ringTiltDelta: number;
  cameraDollyOffsetZ: number;
  lightBoost: number;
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

function resolvePacedPhase(t: number): EvolutionPhaseName {
  if (t <= 0 || t >= 1) return "idle";
  if (t < 0.21) return "awakening"; // 0.0 - 1.5s
  if (t < 0.42) return "energy-accumulation"; // 1.5 - 3.0s
  if (t < 0.5) return "transformation-impact"; // 3.0 - 3.5s
  if (t < 0.85) return "continuous-evolution"; // 3.5 - 6.0s
  return "final-settlement"; // 6.0 - 7.0s
}

interface ChoreographyTuning {
  yawExcursion: number;
  pitchPeak: number;
  separationPeak: number;
  tiltPeak: number;
  scalePeak: number;
  morphPeak: number;
  shakePeak: number;
  particlePeak: number;
}

/**
 * Unified 7.0s Cinematic Evolution Curve (exact pacing requested in Sections 6 & 7):
 * - 0.0-1.5s (0.00-0.21): Anticipation, studio dimming, subsurface awakening
 * - 1.5-3.0s (0.21-0.42): Energy accumulation along curves + progressive pre-evolution camera shake
 * - 3.0-3.5s (0.42-0.50): Controlled transformation impact (peak shake, light burst, 3D shockwave)
 * - 3.5-6.0s (0.50-0.85): Seamless continuous shader material propagation + shake damping recovery
 * - 6.0-7.0s (0.85-1.00): Final settlement, highlight sweep, and zero-snap glide to resting poise
 */
function buildPacedEvolutionFrame(
  tNorm: number,
  tuning: ChoreographyTuning
): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const phase = resolvePacedPhase(t);

  // 0.0-1.5s: Smooth studio dimming & anticipation awakening
  const environmentDim = bellCurve(0.0, 0.34, 0.86, t) * 0.58;
  const awakeningEnergy = bellCurve(0.0, 0.22, 0.48, t);

  // 1.5-3.0s: Energy accumulation builds smoothly toward impact at t=0.43
  const accumulationEnergy = bellCurve(0.18, 0.42, 0.62, t);

  // 1.5-3.0s Progressive Pre-Evolution Shake -> 3.0-3.5s Impact Peak -> Smooth Exponential Recovery
  const buildupLocal = smoothstep(0.2, 0.42, t);
  const buildupShake = Math.pow(buildupLocal, 1.9) * (t <= 0.43 ? 0.55 : 0);
  const impactShake =
    t >= 0.415 && t <= 0.64
      ? Math.exp(-Math.max(0, t - 0.425) * 16.5) * 1.0
      : 0;
  const cameraShakeIntensity = Math.min(
    1,
    Math.max(buildupShake, impactShake) * tuning.shakePeak
  );

  // 3.0-3.5s: Controlled Transformation Impact & Expanding 3D Shockwave
  const impactPulse = bellCurve(0.4, 0.445, 0.56, t);
  const shockwaveProgress =
    t >= 0.42 && t <= 0.68 ? smoothstep(0.42, 0.66, t) : -1;

  // 3.3-6.1s: Continuous Organic Material Wave (zero blocks, silky quintic flow)
  const shaderWaveProgress = smootherstep(0.43, 0.86, t);

  // Coordinated collision-safe physical expansion during evolution, smoothly returning to 0 by t=0.92
  const physicalEnvelope = bellCurve(0.32, 0.6, 0.92, t);
  const particleActivity =
    bellCurve(0.28, 0.56, 0.88, t) * tuning.particlePeak + impactPulse * 0.3;

  // 6.0-7.0s: Final Material Settlement & Highlight Sweep
  const sweepLocal = smoothstep(0.83, 0.99, t);
  const revealSweep = t >= 0.82 ? -0.55 + sweepLocal * 2.2 : -1;

  // Zero-snap sculptural turn: glides smoothly out and returns seamlessly to 0 by t = 0.96!
  const extraGroupYaw =
    Math.sin(smootherstep(0.06, 0.96, t) * Math.PI) * tuning.yawExcursion;
  const extraGroupPitch =
    Math.sin(smootherstep(0.1, 0.94, t) * Math.PI * 2) *
    physicalEnvelope *
    tuning.pitchPeak;

  // Camera glides subtly back during accumulation/expansion, pulls gently closer at settlement, returns to 0
  const cameraDollyOffsetZ =
    bellCurve(0.14, 0.46, 0.86, t) * 0.48 -
    bellCurve(0.76, 0.89, 1.0, t) * 0.24;

  const lightBoost =
    1 -
    environmentDim * 0.18 +
    accumulationEnergy * 0.25 +
    impactPulse * 0.88 +
    physicalEnvelope * 0.2 +
    bellCurve(0.84, 0.92, 1.0, t) * 0.24;

  return {
    phase,
    overallProgress: t,
    environmentDim,
    awakeningEnergy,
    accumulationEnergy,
    shaderWaveProgress,
    morphIntensity: physicalEnvelope * tuning.morphPeak,
    particleActivity: Math.min(1, particleActivity),
    impactPulse,
    shockwaveProgress,
    cameraShakeIntensity,
    revealSweep,
    ringSeparationZ: physicalEnvelope * tuning.separationPeak,
    sculptureScaleMultiplier:
      1 + physicalEnvelope * tuning.scalePeak + impactPulse * 0.025,
    extraGroupYaw,
    extraGroupPitch,
    ringTiltDelta: physicalEnvelope * tuning.tiltPeak,
    cameraDollyOffsetZ,
    lightBoost: Math.max(0.75, lightBoost),
    innerRingReveal: smootherstep(0.48, 0.85, t),
  };
}

/**
 * Refined Reverse-Evolution Rewind Choreography for `Celebrate Again`.
 * Smoothly transitions back to the previous edition (wave 1 -> 0) and holds in anticipation
 * before replaying the full forward evolution.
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
      environmentDim: 0.24 + t * 0.12,
      awakeningEnergy: t * 0.4,
      shaderWaveProgress: 0,
      cameraDollyOffsetZ: 0.18 * (1 - t * 0.4),
      lightBoost: 0.96 + t * 0.06,
      innerRingReveal: 0,
    };
  }

  const t = Math.min(1, Math.max(0, tNorm));
  const reverseWave = 1 - smootherstep(0.06, 0.92, t);
  const envelope = bellCurve(0.04, 0.48, 0.96, t);

  return {
    phase: "rewind",
    overallProgress: t,
    environmentDim: envelope * 0.3,
    awakeningEnergy: envelope * 0.3,
    accumulationEnergy: envelope * 0.38,
    shaderWaveProgress: reverseWave,
    morphIntensity: envelope * 0.3,
    particleActivity: envelope * 0.38,
    impactPulse: 0,
    shockwaveProgress: -1,
    cameraShakeIntensity: 0,
    revealSweep: -1,
    ringSeparationZ: envelope * 0.2,
    sculptureScaleMultiplier: 1 - envelope * 0.025,
    extraGroupYaw: -Math.sin(t * Math.PI) * 0.35,
    extraGroupPitch: -envelope * 0.06,
    ringTiltDelta: envelope * 0.08,
    cameraDollyOffsetZ: envelope * 0.26,
    lightBoost: 1 + envelope * 0.12,
    innerRingReveal: reverseWave,
  };
}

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
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.72,
        pitchPeak: 0.16,
        separationPeak: 0.32,
        tiltPeak: 0.14,
        scalePeak: 0.052,
        morphPeak: 0.82,
        shakePeak: 0.72,
        particlePeak: 0.68,
      }),
  },
  "crystal-formation": {
    id: "crystal-formation",
    shaderStyleIndex: 1,
    label: "Crystal Formation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.65,
        pitchPeak: 0.2,
        separationPeak: 0.38,
        tiltPeak: 0.18,
        scalePeak: 0.062,
        morphPeak: 0.92,
        shakePeak: 0.82,
        particlePeak: 0.82,
      }),
  },
  "obsidian-fracture": {
    id: "obsidian-fracture",
    shaderStyleIndex: 2,
    label: "Obsidian Fracture",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.68,
        pitchPeak: -0.18,
        separationPeak: 0.42,
        tiltPeak: 0.2,
        scalePeak: 0.06,
        morphPeak: 0.88,
        shakePeak: 0.92,
        particlePeak: 0.84,
      }),
  },
  "metallic-forging": {
    id: "metallic-forging",
    shaderStyleIndex: 3,
    label: "Metallic Forging",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.78,
        pitchPeak: 0.15,
        separationPeak: 0.3,
        tiltPeak: 0.16,
        scalePeak: 0.05,
        morphPeak: 0.72,
        shakePeak: 0.86,
        particlePeak: 0.88,
      }),
  },
  "diamond-crystallization": {
    id: "diamond-crystallization",
    shaderStyleIndex: 4,
    label: "Diamond Crystallization (Sovereign)",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.92,
        pitchPeak: 0.22,
        separationPeak: 0.48,
        tiltPeak: 0.22,
        scalePeak: 0.078,
        morphPeak: 0.95,
        shakePeak: 0.95,
        particlePeak: 0.94,
      }),
  },
  "molecular-reassembly": {
    id: "molecular-reassembly",
    shaderStyleIndex: 5,
    label: "Molecular Reassembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.76,
        pitchPeak: 0.15,
        separationPeak: 0.4,
        tiltPeak: 0.19,
        scalePeak: 0.064,
        morphPeak: 0.92,
        shakePeak: 0.68,
        particlePeak: 0.88,
      }),
  },
  "thermal-oxidation": {
    id: "thermal-oxidation",
    shaderStyleIndex: 6,
    label: "Thermal Oxidation",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.66,
        pitchPeak: -0.14,
        separationPeak: 0.26,
        tiltPeak: 0.13,
        scalePeak: 0.044,
        morphPeak: 0.55,
        shakePeak: 0.66,
        particlePeak: 0.64,
      }),
  },
  "energy-infusion": {
    id: "energy-infusion",
    shaderStyleIndex: 7,
    label: "Energy Infusion",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.82,
        pitchPeak: 0.18,
        separationPeak: 0.38,
        tiltPeak: 0.18,
        scalePeak: 0.062,
        morphPeak: 0.78,
        shakePeak: 0.86,
        particlePeak: 0.86,
      }),
  },
  "surface-material-shedding": {
    id: "surface-material-shedding",
    shaderStyleIndex: 8,
    label: "Surface Material Shedding",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.64,
        pitchPeak: -0.16,
        separationPeak: 0.34,
        tiltPeak: 0.16,
        scalePeak: 0.052,
        morphPeak: 0.74,
        shakePeak: 0.76,
        particlePeak: 0.8,
      }),
  },
  "magnetic-fragment-reconstruction": {
    id: "magnetic-fragment-reconstruction",
    shaderStyleIndex: 9,
    label: "Magnetic Fragment Reconstruction",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.86,
        pitchPeak: 0.17,
        separationPeak: 0.44,
        tiltPeak: 0.21,
        scalePeak: 0.068,
        morphPeak: 0.86,
        shakePeak: 0.84,
        particlePeak: 0.9,
      }),
  },
  "precision-mechanical-assembly": {
    id: "precision-mechanical-assembly",
    shaderStyleIndex: 10,
    label: "Precision Mechanical Assembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.78,
        pitchPeak: 0.16,
        separationPeak: 0.42,
        tiltPeak: 0.2,
        scalePeak: 0.058,
        morphPeak: 0.64,
        shakePeak: 0.78,
        particlePeak: 0.62,
      }),
  },
  "iridescent-phase-transformation": {
    id: "iridescent-phase-transformation",
    shaderStyleIndex: 11,
    label: "Iridescent Phase Transformation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.8,
        pitchPeak: 0.15,
        separationPeak: 0.32,
        tiltPeak: 0.15,
        scalePeak: 0.052,
        morphPeak: 0.68,
        shakePeak: 0.68,
        particlePeak: 0.76,
      }),
  },
  "metallic-fluid-solidification": {
    id: "metallic-fluid-solidification",
    shaderStyleIndex: 12,
    label: "Metallic Fluid Solidification",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.72,
        pitchPeak: 0.14,
        separationPeak: 0.3,
        tiltPeak: 0.15,
        scalePeak: 0.054,
        morphPeak: 0.82,
        shakePeak: 0.74,
        particlePeak: 0.72,
      }),
  },
  "light-driven-reconstruction": {
    id: "light-driven-reconstruction",
    shaderStyleIndex: 13,
    label: "Light-Driven Material Reconstruction",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.66,
        pitchPeak: 0.14,
        separationPeak: 0.28,
        tiltPeak: 0.14,
        scalePeak: 0.048,
        morphPeak: 0.58,
        shakePeak: 0.62,
        particlePeak: 0.68,
      }),
  },
  "controlled-geometric-morphing": {
    id: "controlled-geometric-morphing",
    shaderStyleIndex: 14,
    label: "Controlled Geometric Morphing",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildPacedEvolutionFrame(t, {
        yawExcursion: 0.8,
        pitchPeak: 0.19,
        separationPeak: 0.4,
        tiltPeak: 0.19,
        scalePeak: 0.062,
        morphPeak: 0.92,
        shakePeak: 0.78,
        particlePeak: 0.78,
      }),
  },
};

export const IDLE_EVOLUTION_FRAME: EvolutionFrameKinematics = {
  phase: "idle",
  overallProgress: 1,
  environmentDim: 0,
  awakeningEnergy: 0,
  accumulationEnergy: 0,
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
