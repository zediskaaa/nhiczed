import type { EvolutionStyleId } from "@/editions/types";

export type EvolutionPhaseName =
  | "idle"
  | "rewind"
  | "awakening" // Phase 1: 0.00 - 0.18
  | "energy-accumulation" // Phase 2: 0.18 - 0.39 (progressive buildup & camera shake)
  | "transformation-impact" // Phase 3: 0.39 - 0.47 (peak controlled impact & wave ignition)
  | "continuous-evolution" // Phase 4: 0.47 - 0.84 (seamless material propagation)
  | "final-settlement"; // Phase 5: 0.84 - 1.00 (harmonic resolution & smooth landing at 2π ≡ 0)

export const EVOLUTION_TIMING_CONSTANTS = {
  /** Exact normalized point where Phase 3 Transformation Impact & Refractive Ripple ignite (synced with Web Audio). */
  IMPACT_NORM: 0.38,
  /** Exact normalized point where Phase 4 continuous material & ripple finish, opening Phase 5 unobstructed Final Reveal. */
  RESOLVE_NORM: 0.79,
  /** Exact normalized point where Celebration Modal & Milestone Number Reveal enter AFTER the unobstructed reveal window. */
  REVEAL_READY_NORM: 0.95,
  /** Continuous reverse-rewind duration for Celebrate Again before flowing seamlessly into Phase 1. */
  REWIND_DURATION_SEC: 1.65,
  /** Total forward shot duration for monthly editions (~7.4s gives clean unobstructed appreciation window). */
  STANDARD_FORWARD_SEC: 7.4,
  /** Total forward shot duration for October 3 Sovereign Anniversary editions. */
  ANNIVERSARY_FORWARD_SEC: 8.2,
} as const;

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
  /** Controlled directional camera impulse at impact [0..1] (isolated to camera layer). */
  cameraImpactImpulse: number;
  cameraShakeIntensity: number;
  /** Dynamic edition-colored core point-light intensity illuminating the rings during ripple release. */
  rippleLightIntensity: number;
  revealSweep: number;
  ringSeparationZ: number;
  sculptureScaleMultiplier: number;
  /** Monotonic 0 -> 2π continuous forward turn (ZERO mid-shot reversal, ZERO end-of-shot snap!). */
  extraGroupYaw: number;
  /** Single smooth arch pitch offset (ZERO double-reversal!). */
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

function resolveContinuousPhase(t: number): EvolutionPhaseName {
  if (t <= 0 || t >= 1) return "idle";
  if (t < 0.18) return "awakening";
  if (t < EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM) return "energy-accumulation";
  if (t < 0.47) return "transformation-impact";
  if (t < EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM) return "continuous-evolution";
  return "final-settlement";
}

interface ChoreographyTuning {
  /** Number of full 360° continuous forward turns (1 = one silky 2π revolution ending cleanly at 0°). */
  fullTurns: number;
  pitchPeak: number;
  separationPeak: number;
  tiltPeak: number;
  scalePeak: number;
  morphPeak: number;
  shakePeak: number;
  particlePeak: number;
}

/**
 * Single Uninterrupted Continuous-Shot Evolution Curve
 * ----------------------------------------------------------------------------
 * - Strict forward progression throughout (zero pauses, zero mid-way direction reversals).
 * - Monotonic 0 -> 2π revolution guarantees landing cleanly at exact 0° equilibrium with zero snap.
 * - Synchronized precisely with EVOLUTION_TIMING_CONSTANTS for sample-accurate audio lock.
 */
function buildContinuousShotFrame(
  tNorm: number,
  tuning: ChoreographyTuning
): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const phase = resolveContinuousPhase(t);
  const imp = EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM; // 0.39
  const res = EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM; // 0.84

  // Phase 1 (0.00 -> 0.18): Interface dissolves + smooth atmospheric dim & subsurface awakening
  const environmentDim = bellCurve(0.0, 0.32, 0.82, t) * 0.56;
  const awakeningEnergy = bellCurve(0.02, 0.19, 0.42, t);

  // Phase 2 (0.14 -> 0.38): Continuous energy accumulation + brief pre-impact light pulse sweeping the rings
  const accumulationEnergy = bellCurve(0.14, imp, 0.56, t);

  // Progressive smooth noise camera vibration (0.16 -> 0.38) -> Crisp Impact Peak (0.38) -> Smooth Damping Recovery
  const buildupLocal = smoothstep(0.16, imp, t);
  const buildupShake = t <= imp ? Math.pow(buildupLocal, 1.9) * 0.48 : 0;
  const impactDecay =
    t >= imp - 0.004 && t <= 0.64
      ? Math.exp(-Math.max(0, t - imp) * 14.5)
      : 0;
  const cameraShakeIntensity = Math.min(
    1,
    Math.max(buildupShake, impactDecay) * tuning.shakePeak
  );

  // Crisp single directional recoil impulse right at Transformation Impact (strictly camera-layer)
  const cameraImpactImpulse =
    t >= imp && t <= imp + 0.16
      ? Math.sin(smoothstep(imp, imp + 0.032, t) * Math.PI * 0.5) *
        Math.exp(-(t - imp) * 24.0) *
        tuning.shakePeak
      : 0;

  // Phase 3 & 4 (0.38 -> 0.78): Controlled Transformation Impact & Multi-Layered Refractive 3D Energy Ripple
  const impactPulse = bellCurve(imp - 0.022, imp + 0.018, imp + 0.14, t);
  const shockwaveProgress =
    t >= imp && t <= res + 0.01 ? smoothstep(imp, res, t) : -1;

  // Dynamic core light emitted by the expanding ripple illuminating the rings' inner bevels
  const rippleLightIntensity =
    impactPulse * 1.0 +
    (shockwaveProgress >= 0 ? Math.sin(shockwaveProgress * Math.PI) * 0.58 : 0);

  // Phase 4 (0.38 -> 0.79): Strictly monotonic continuous 3D surface evolution
  const shaderWaveProgress = smootherstep(imp, res, t);

  // Smooth collision-safe dihedral opening & orbital particle emergence (dissipating before Phase 5 reveal)
  const physicalEnvelope = bellCurve(0.22, 0.54, 0.86, t);
  const particleActivity =
    bellCurve(0.2, 0.5, 0.8, t) * tuning.particlePeak + impactPulse * 0.28;

  // Phase 5 (0.79 -> 0.95): Unobstructed Final Reveal — craftsmanship highlight sweep glides across settled material
  // Plus a brief pre-impact energy sweep right before ripple ignition (0.31 -> 0.38)
  const preSweep =
    t >= 0.3 && t <= imp + 0.01
      ? -0.45 + smoothstep(0.3, imp, t) * 1.95
      : -1;
  const finalSweep =
    t >= 0.79 ? -0.5 + smoothstep(0.79, 0.94, t) * 2.15 : -1;
  const revealSweep = finalSweep > -0.95 ? finalSweep : preSweep;

  // STRICTLY MONOTONIC 0 -> 2π*fullTurns continuous forward rotation (finishes cleanly by t = 0.94)
  const monotonicTurn =
    0.72 * smootherstep(0.0, 0.95, t) + 0.28 * smoothstep(0.0, 0.95, t);
  const extraGroupYaw = monotonicTurn * Math.PI * 2 * tuning.fullTurns;

  // Single smooth elevation arch settling cleanly before unobstructed Phase 5 reveal
  const extraGroupPitch = bellCurve(0.04, 0.42, 0.92, t) * tuning.pitchPeak;

  // Continuous camera dolly arc: pulls back slightly for grandeur, gently moves in for unobstructed Final Reveal
  const cameraDollyOffsetZ =
    bellCurve(0.06, 0.42, 0.84, t) * 0.46 -
    bellCurve(0.74, 0.88, 1.0, t) * 0.22;

  const lightBoost =
    1 -
    environmentDim * 0.16 +
    accumulationEnergy * 0.24 +
    impactPulse * 0.9 +
    physicalEnvelope * 0.16 +
    bellCurve(0.79, 0.88, 0.97, t) * 0.22;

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
    cameraImpactImpulse,
    cameraShakeIntensity,
    rippleLightIntensity,
    revealSweep,
    ringSeparationZ: physicalEnvelope * tuning.separationPeak,
    sculptureScaleMultiplier:
      1 + physicalEnvelope * tuning.scalePeak + impactPulse * 0.022,
    extraGroupYaw,
    extraGroupPitch,
    ringTiltDelta: physicalEnvelope * tuning.tiltPeak,
    cameraDollyOffsetZ,
    lightBoost: Math.max(0.76, lightBoost),
    innerRingReveal: smootherstep(imp + 0.04, res, t),
  };
}

/**
 * Seamless Continuous Rewind Curve for Celebrate Again (0 -> 1.65s).
 * Unwinds the current material back to the exact previous edition (wave 1 -> 0) and flows
 * immediately into Phase 1 without any dead freeze or hesitation pause.
 */
export function evaluateRewindFrame(tNorm: number): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const reverseWave = 1 - smootherstep(0.04, 0.94, t);
  const envelope = bellCurve(0.0, 0.48, 1.0, t);

  return {
    phase: "rewind",
    overallProgress: t,
    environmentDim: smootherstep(0, 1, t) * 0.28,
    awakeningEnergy: envelope * 0.28,
    accumulationEnergy: envelope * 0.34,
    shaderWaveProgress: reverseWave,
    morphIntensity: envelope * 0.25,
    particleActivity: envelope * 0.32,
    impactPulse: 0,
    shockwaveProgress: -1,
    cameraImpactImpulse: 0,
    cameraShakeIntensity: 0,
    rippleLightIntensity: 0,
    revealSweep: -1,
    ringSeparationZ: envelope * 0.16,
    sculptureScaleMultiplier: 1 - envelope * 0.022,
    // Gentle smooth pullback that lands cleanly at 0° right as forward 0 -> 2π revolution starts
    extraGroupYaw: -Math.sin(t * Math.PI) * 0.26,
    extraGroupPitch: -envelope * 0.05,
    ringTiltDelta: envelope * 0.06,
    cameraDollyOffsetZ: envelope * 0.22,
    lightBoost: 1 + envelope * 0.1,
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
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.15,
        separationPeak: 0.3,
        tiltPeak: 0.14,
        scalePeak: 0.05,
        morphPeak: 0.8,
        shakePeak: 0.74,
        particlePeak: 0.66,
      }),
  },
  "crystal-formation": {
    id: "crystal-formation",
    shaderStyleIndex: 1,
    label: "Crystal Formation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.18,
        separationPeak: 0.36,
        tiltPeak: 0.17,
        scalePeak: 0.06,
        morphPeak: 0.9,
        shakePeak: 0.82,
        particlePeak: 0.8,
      }),
  },
  "obsidian-fracture": {
    id: "obsidian-fracture",
    shaderStyleIndex: 2,
    label: "Obsidian Fracture",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: -0.16,
        separationPeak: 0.4,
        tiltPeak: 0.19,
        scalePeak: 0.058,
        morphPeak: 0.86,
        shakePeak: 0.92,
        particlePeak: 0.82,
      }),
  },
  "metallic-forging": {
    id: "metallic-forging",
    shaderStyleIndex: 3,
    label: "Metallic Forging",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.14,
        separationPeak: 0.28,
        tiltPeak: 0.15,
        scalePeak: 0.048,
        morphPeak: 0.72,
        shakePeak: 0.86,
        particlePeak: 0.84,
      }),
  },
  "diamond-crystallization": {
    id: "diamond-crystallization",
    shaderStyleIndex: 4,
    label: "Diamond Crystallization (Sovereign)",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.2,
        separationPeak: 0.46,
        tiltPeak: 0.21,
        scalePeak: 0.072,
        morphPeak: 0.92,
        shakePeak: 0.95,
        particlePeak: 0.9,
      }),
  },
  "molecular-reassembly": {
    id: "molecular-reassembly",
    shaderStyleIndex: 5,
    label: "Molecular Reassembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.14,
        separationPeak: 0.38,
        tiltPeak: 0.18,
        scalePeak: 0.06,
        morphPeak: 0.88,
        shakePeak: 0.7,
        particlePeak: 0.84,
      }),
  },
  "thermal-oxidation": {
    id: "thermal-oxidation",
    shaderStyleIndex: 6,
    label: "Thermal Oxidation",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: -0.13,
        separationPeak: 0.26,
        tiltPeak: 0.13,
        scalePeak: 0.044,
        morphPeak: 0.56,
        shakePeak: 0.68,
        particlePeak: 0.62,
      }),
  },
  "energy-infusion": {
    id: "energy-infusion",
    shaderStyleIndex: 7,
    label: "Energy Infusion",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.17,
        separationPeak: 0.36,
        tiltPeak: 0.17,
        scalePeak: 0.06,
        morphPeak: 0.78,
        shakePeak: 0.86,
        particlePeak: 0.84,
      }),
  },
  "surface-material-shedding": {
    id: "surface-material-shedding",
    shaderStyleIndex: 8,
    label: "Surface Material Shedding",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: -0.15,
        separationPeak: 0.32,
        tiltPeak: 0.15,
        scalePeak: 0.05,
        morphPeak: 0.72,
        shakePeak: 0.76,
        particlePeak: 0.78,
      }),
  },
  "magnetic-fragment-reconstruction": {
    id: "magnetic-fragment-reconstruction",
    shaderStyleIndex: 9,
    label: "Magnetic Fragment Reconstruction",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.16,
        separationPeak: 0.42,
        tiltPeak: 0.2,
        scalePeak: 0.064,
        morphPeak: 0.84,
        shakePeak: 0.84,
        particlePeak: 0.88,
      }),
  },
  "precision-mechanical-assembly": {
    id: "precision-mechanical-assembly",
    shaderStyleIndex: 10,
    label: "Precision Mechanical Assembly",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.15,
        separationPeak: 0.38,
        tiltPeak: 0.18,
        scalePeak: 0.055,
        morphPeak: 0.64,
        shakePeak: 0.8,
        particlePeak: 0.62,
      }),
  },
  "iridescent-phase-transformation": {
    id: "iridescent-phase-transformation",
    shaderStyleIndex: 11,
    label: "Iridescent Phase Transformation",
    particleStyle: "crystals",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.14,
        separationPeak: 0.3,
        tiltPeak: 0.14,
        scalePeak: 0.05,
        morphPeak: 0.68,
        shakePeak: 0.7,
        particlePeak: 0.74,
      }),
  },
  "metallic-fluid-solidification": {
    id: "metallic-fluid-solidification",
    shaderStyleIndex: 12,
    label: "Metallic Fluid Solidification",
    particleStyle: "embers",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.14,
        separationPeak: 0.28,
        tiltPeak: 0.14,
        scalePeak: 0.052,
        morphPeak: 0.8,
        shakePeak: 0.74,
        particlePeak: 0.7,
      }),
  },
  "light-driven-reconstruction": {
    id: "light-driven-reconstruction",
    shaderStyleIndex: 13,
    label: "Light-Driven Material Reconstruction",
    particleStyle: "dust",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.13,
        separationPeak: 0.26,
        tiltPeak: 0.13,
        scalePeak: 0.046,
        morphPeak: 0.58,
        shakePeak: 0.64,
        particlePeak: 0.66,
      }),
  },
  "controlled-geometric-morphing": {
    id: "controlled-geometric-morphing",
    shaderStyleIndex: 14,
    label: "Controlled Geometric Morphing",
    particleStyle: "magnetic",
    evaluateFrame: (t) =>
      buildContinuousShotFrame(t, {
        fullTurns: 1,
        pitchPeak: 0.18,
        separationPeak: 0.38,
        tiltPeak: 0.18,
        scalePeak: 0.06,
        morphPeak: 0.9,
        shakePeak: 0.78,
        particlePeak: 0.76,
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
  cameraImpactImpulse: 0,
  cameraShakeIntensity: 0,
  rippleLightIntensity: 0,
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
