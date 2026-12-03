import type { EvolutionStyleId } from "@/editions/types";

export type EvolutionPhaseName =
  | "idle"
  | "rewind"
  | "anticipation" // Phase 1: 0.00 - 0.30 (neutral silver buildup, zero upcoming color hints)
  | "material-transformation" // Phase 2: 0.30 - 0.62 (sculpture itself reveals the new color first)
  | "color-reveal" // Phase 3: 0.62 - 0.65 (new material clearly recognized on rings)
  | "refractive-shockwave" // Phase 4: 0.65 - 0.89 (clean environmental refractive shockwave release)
  | "final-settlement"; // Phase 5: 0.89 - 1.00 (stabilization, unobstructed hero view, 2π ≡ 0)

export const EVOLUTION_TIMING_CONSTANTS = {
  /** Exact normalized point where Phase 2 Material Transformation ignites directly on the rings. */
  IMPACT_NORM: 0.3,
  /** Exact normalized point where the rings reach 100% transformed material & unmistakable color reveal. */
  MATERIAL_REVEALED_NORM: 0.62,
  /**
   * Exact normalized point where Phase 4 Clean Refractive Shockwave releases AFTER the sculpture
   * has already unveiled its new color — reinforcing the reveal instead of spoiling it.
   */
  RIPPLE_RELEASE_NORM: 0.65,
  /** Exact normalized point where the shockwave fully dissipates into unobstructed Phase 5 Settlement. */
  RESOLVE_NORM: 0.89,
  /** Exact normalized point where Celebration Modal & Guess Result enter smoothly. */
  REVEAL_READY_NORM: 0.96,
  /** Continuous reverse-rewind duration for Celebrate Again before flowing seamlessly into Phase 1. */
  REWIND_DURATION_SEC: 1.65,
  /** Total forward shot duration for monthly editions (~7.8s for clean, unhurried reveal pacing). */
  STANDARD_FORWARD_SEC: 7.8,
  /** Total forward shot duration for October 3 Sovereign Anniversary editions. */
  ANNIVERSARY_FORWARD_SEC: 8.6,
} as const;

export interface EvolutionFrameKinematics {
  phase: EvolutionPhaseName;
  overallProgress: number;
  environmentDim: number;
  awakeningEnergy: number;
  accumulationEnergy: number;
  /** Strictly monotonic [0..1] propagation of the new material directly on the 3D sculpture rings. */
  shaderWaveProgress: number;
  /**
   * Explicit anti-spoiler gate [0..1] controlling when surrounding lighting, background aura,
   * and particles may inherit the newly revealed edition's colors. Guaranteed strictly 0.0
   * until the sculpture itself has clearly transformed (>= 0.50).
   */
  environmentColorBlend: number;
  morphIntensity: number;
  particleActivity: number;
  impactPulse: number;
  /** Clean screen-space refractive shockwave progress [0..1] during Phase 4 (0.65 -> 0.89), or -1 when inactive. */
  shockwaveProgress: number;
  /** Controlled intensity envelope [0..1] for the screen-space refractive shockwave. */
  shockwaveStrength: number;
  /** Controlled directional camera impulse at transformation impact & subtle secondary pulse at ripple release. */
  cameraImpactImpulse: number;
  cameraShakeIntensity: number;
  /** Dynamic newly-revealed edition core light radiating subtly during Phase 4 Energy Release. */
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
  if (t < EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM) return "anticipation";
  if (t < EVOLUTION_TIMING_CONSTANTS.MATERIAL_REVEALED_NORM) {
    return "material-transformation";
  }
  if (t < EVOLUTION_TIMING_CONSTANTS.RIPPLE_RELEASE_NORM) return "color-reveal";
  if (t < EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM) {
    return "refractive-shockwave";
  }
  return "final-settlement";
}

interface ChoreographyTuning {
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
 * Single Uninterrupted Anti-Spoiler Evolution Curve
 * ----------------------------------------------------------------------------
 * Strict Reveal Hierarchy:
 *   1. Phase 1 (0.00 -> 0.30): Neutral silver anticipation & buildup (ZERO color spoilers).
 *   2. Phase 2 (0.30 -> 0.62): Sculpture transforms directly across both rings first.
 *   3. Phase 3 (0.62 -> 0.65): Newly evolved color clearly recognizable on the sculpture.
 *   4. Phase 4 (0.65 -> 0.89): Clean screen-space refractive shockwave & environment light respond.
 *   5. Phase 5 (0.89 -> 1.00): Unobstructed settlement at exact 2π ≡ 0° -> Modal reveal at 0.96.
 */
function buildContinuousShotFrame(
  tNorm: number,
  tuning: ChoreographyTuning
): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const phase = resolveContinuousPhase(t);
  const imp = EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM; // 0.30
  const matDone = EVOLUTION_TIMING_CONSTANTS.MATERIAL_REVEALED_NORM; // 0.62
  const ripStart = EVOLUTION_TIMING_CONSTANTS.RIPPLE_RELEASE_NORM; // 0.65
  const res = EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM; // 0.89

  // Phase 1 (0.00 -> 0.30): Subtle atmospheric dim + strictly neutral energy accumulation
  const environmentDim = bellCurve(0.0, 0.28, 0.72, t) * 0.5;
  const awakeningEnergy = bellCurve(0.02, 0.16, 0.34, t);
  const accumulationEnergy = bellCurve(0.11, imp, 0.44, t);

  // Progressive controlled noise shake building into transformation impact, damping smoothly before ripple
  const buildupLocal = smoothstep(0.12, imp, t);
  const buildupShake = t <= imp ? Math.pow(buildupLocal, 1.85) * 0.46 : 0;
  const transformDecay =
    t >= imp - 0.004 && t <= 0.54
      ? Math.exp(-Math.max(0, t - imp) * 15.0)
      : 0;
  const rippleMicroShake =
    t >= ripStart && t <= ripStart + 0.12
      ? Math.exp(-(t - ripStart) * 26.0) * 0.32
      : 0;
  const cameraShakeIntensity = Math.min(
    1,
    Math.max(buildupShake, transformDecay, rippleMicroShake) * tuning.shakePeak
  );

  // Primary directional camera impulse at Material Transformation + refined shorter impulse at Energy Release
  const transformImpulse =
    t >= imp && t <= imp + 0.14
      ? Math.sin(smoothstep(imp, imp + 0.028, t) * Math.PI * 0.5) *
        Math.exp(-(t - imp) * 25.0) *
        tuning.shakePeak
      : 0;
  const rippleImpulse =
    t >= ripStart && t <= ripStart + 0.11
      ? Math.sin(smoothstep(ripStart, ripStart + 0.022, t) * Math.PI * 0.5) *
        Math.exp(-(t - ripStart) * 28.0) *
        tuning.shakePeak *
        0.52
      : 0;
  const cameraImpactImpulse = Math.max(transformImpulse, rippleImpulse);

  // Phase 2 (0.30 -> 0.62): Strictly monotonic continuous 3D surface evolution ON THE RINGS FIRST
  const shaderWaveProgress = smootherstep(imp, matDone, t);
  const impactPulse = bellCurve(imp - 0.018, imp + 0.015, imp + 0.11, t);

  // Explicit Anti-Spoiler Gate: surrounding environment/lighting/particles stay strictly neutral /
  // previous-material until the sculpture itself has revealed its new color (>= 0.50 -> 0.72).
  const environmentColorBlend = smootherstep(0.5, 0.72, t);

  // Phase 4 (0.65 -> 0.89): Clean Screen-Space Refractive Shockwave AFTER the color reveal!
  const shockwaveProgress =
    t >= ripStart && t <= res ? smoothstep(ripStart, res, t) : -1;
  const shockwaveStrength =
    shockwaveProgress >= 0
      ? Math.sin(Math.min(1, shockwaveProgress) * Math.PI) * 0.92 +
        bellCurve(ripStart, ripStart + 0.045, ripStart + 0.16, t) * 0.22
      : 0;

  // Edition-tinted core light activates ONLY during Phase 4 Energy Release (never before color reveal!)
  const rippleLightIntensity =
    shockwaveProgress >= 0
      ? bellCurve(ripStart, ripStart + 0.055, res, t) * 0.88
      : 0;

  // Collision-safe dihedral opening & subtle localized orbital particles
  const physicalEnvelope = bellCurve(0.18, 0.48, 0.86, t);
  const particleActivity =
    bellCurve(0.18, 0.46, 0.78, t) * tuning.particlePeak * 0.75;

  // Neutral pre-transform sweep (0.22 -> 0.30) + Final craftsmanship specular sweep (0.86 -> 0.96)
  const preSweep =
    t >= 0.22 && t <= imp + 0.008
      ? -0.45 + smoothstep(0.22, imp, t) * 1.9
      : -1;
  const finalSweep =
    t >= 0.86 ? -0.5 + smoothstep(0.86, 0.96, t) * 2.15 : -1;
  const revealSweep = finalSweep > -0.95 ? finalSweep : preSweep;

  // STRICTLY MONOTONIC 0 -> 2π*fullTurns continuous forward rotation (completes cleanly at t = 0.94)
  const monotonicTurn =
    0.72 * smootherstep(0.0, 0.94, t) + 0.28 * smoothstep(0.0, 0.94, t);
  const extraGroupYaw = monotonicTurn * Math.PI * 2 * tuning.fullTurns;

  // Single smooth elevation arch settling cleanly before unobstructed Phase 5 settlement
  const extraGroupPitch = bellCurve(0.04, 0.42, 0.91, t) * tuning.pitchPeak;

  // Continuous camera dolly arc: pulls gently back for spatial breath, settles cleanly in for Final Reveal
  const cameraDollyOffsetZ =
    bellCurve(0.06, 0.44, 0.86, t) * 0.44 -
    bellCurve(0.76, 0.9, 1.0, t) * 0.18;

  const lightBoost =
    1 -
    environmentDim * 0.16 +
    accumulationEnergy * 0.22 +
    impactPulse * 0.78 +
    rippleLightIntensity * 0.38 +
    bellCurve(0.86, 0.92, 0.98, t) * 0.18;

  return {
    phase,
    overallProgress: t,
    environmentDim,
    awakeningEnergy,
    accumulationEnergy,
    shaderWaveProgress,
    environmentColorBlend,
    morphIntensity: physicalEnvelope * tuning.morphPeak,
    particleActivity: Math.min(1, particleActivity),
    impactPulse,
    shockwaveProgress,
    shockwaveStrength: Math.min(1.15, shockwaveStrength),
    cameraImpactImpulse,
    cameraShakeIntensity,
    rippleLightIntensity,
    revealSweep,
    ringSeparationZ: physicalEnvelope * tuning.separationPeak,
    sculptureScaleMultiplier:
      1 +
      physicalEnvelope * tuning.scalePeak +
      impactPulse * 0.018 +
      rippleLightIntensity * 0.014,
    extraGroupYaw,
    extraGroupPitch,
    ringTiltDelta: physicalEnvelope * tuning.tiltPeak,
    cameraDollyOffsetZ,
    lightBoost: Math.max(0.78, lightBoost),
    innerRingReveal: smootherstep(imp + 0.04, matDone, t),
  };
}

/**
 * Seamless Continuous Rewind Curve for Celebrate Again (0 -> 1.65s).
 * Unwinds the current material cleanly back to the exact previous edition (wave 1 -> 0).
 */
export function evaluateRewindFrame(tNorm: number): EvolutionFrameKinematics {
  const t = Math.min(1, Math.max(0, tNorm));
  const reverseWave = 1 - smootherstep(0.04, 0.94, t);
  const envelope = bellCurve(0.0, 0.48, 1.0, t);

  return {
    phase: "rewind",
    overallProgress: t,
    environmentDim: smootherstep(0, 1, t) * 0.28,
    awakeningEnergy: envelope * 0.26,
    accumulationEnergy: envelope * 0.3,
    shaderWaveProgress: reverseWave,
    environmentColorBlend: reverseWave,
    morphIntensity: envelope * 0.22,
    particleActivity: envelope * 0.26,
    impactPulse: 0,
    shockwaveProgress: -1,
    shockwaveStrength: 0,
    cameraImpactImpulse: 0,
    cameraShakeIntensity: 0,
    rippleLightIntensity: 0,
    revealSweep: -1,
    ringSeparationZ: envelope * 0.16,
    sculptureScaleMultiplier: 1 - envelope * 0.02,
    extraGroupYaw: -Math.sin(t * Math.PI) * 0.24,
    extraGroupPitch: -envelope * 0.05,
    ringTiltDelta: envelope * 0.06,
    cameraDollyOffsetZ: envelope * 0.2,
    lightBoost: 1 + envelope * 0.08,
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
  environmentColorBlend: 1,
  morphIntensity: 0,
  particleActivity: 0,
  impactPulse: 0,
  shockwaveProgress: -1,
  shockwaveStrength: 0,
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
