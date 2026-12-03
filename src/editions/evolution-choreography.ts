import type { EvolutionStyleId } from "@/editions/types";

export type EvolutionPhaseName =
  | "idle"
  | "awakening" // Phase 1
  | "activation" // Phase 2
  | "physical-evolution" // Phase 3
  | "completion" // Phase 4
  | "final-reveal"; // Phase 5

export interface EvolutionFrameKinematics {
  phase: EvolutionPhaseName;
  /** Overall normalized progress [0..1]. */
  overallProgress: number;
  /** Phase 1 subsurface awakening intensity [0..1]. */
  awakeningEnergy: number;
  /** Phase 2-4 shader propagation progress [0..1]. */
  shaderWaveProgress: number;
  /** Phase 3 vertex displacement & physical morph intensity [0..1]. */
  morphIntensity: number;
  /** Phase 5 final highlight sweep coordinate [-0.6 .. 1.6]. */
  revealSweep: number;
  /** Physical separation offset along Z for Ring A & Ring B (world units). */
  ringSeparationZ: number;
  /** Radial expansion scale multiplier [1.0 .. 1.14]. */
  sculptureScaleMultiplier: number;
  /** Extra sculptural rotation offsets (radians) during transformation. */
  extraGroupYaw: number;
  extraGroupPitch: number;
  extraRingATilt: number;
  extraRingBTilt: number;
  /** Camera dolly Z offset (negative pulls closer for dramatic reveal, positive pulls back during expansion). */
  cameraDollyOffsetZ: number;
  /** Studio light boost multiplier during crest of transformation. */
  lightBoost: number;
  /** Sovereign inner 3rd ring reveal scale [0..1] for Anniversary/Crystal editions. */
  innerRingReveal: number;
}

export interface EvolutionStyleModule {
  id: EvolutionStyleId;
  shaderStyleIndex: number;
  label: string;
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

function resolvePhaseName(t: number): EvolutionPhaseName {
  if (t <= 0 || t >= 1) return "idle";
  if (t < 0.17) return "awakening";
  if (t < 0.42) return "activation";
  if (t < 0.68) return "physical-evolution";
  if (t < 0.87) return "completion";
  return "final-reveal";
}

function buildStandardFivePhaseBase(tNorm: number) {
  const t = Math.min(1, Math.max(0, tNorm));
  const phase = resolvePhaseName(t);

  // Phase 1: Awakening builds from 0 -> 0.18, gently subsiding as material wave takes over
  const awakeningEnergy = bellCurve(0.0, 0.16, 0.42, t);

  // Phase 2 -> Phase 4: Material wave travels organically across 0.15 -> 0.85
  const shaderWaveProgress = smootherstep(0.14, 0.85, t);

  // Phase 3: Physical separation & geometric morph peaks around t = 0.52
  const physicalEnvelope = bellCurve(0.24, 0.52, 0.82, t);

  // Phase 5: Final craftsmanship highlight sweep & restrained camera settle (0.84 -> 0.99)
  const revealLocal = smoothstep(0.83, 0.99, t);
  const revealSweep = t >= 0.82 ? -0.5 + revealLocal * 2.1 : -1.0;

  // Camera pulls slightly back during Phase 3 physical expansion, then glides subtly closer in Phase 5 before resting
  const expansionPullback = physicalEnvelope * 0.48;
  const finalDolly = bellCurve(0.82, 0.91, 1.0, t) * -0.26;

  return {
    t,
    phase,
    awakeningEnergy,
    shaderWaveProgress,
    physicalEnvelope,
    revealSweep,
    cameraDollyOffsetZ: expansionPullback + finalDolly,
    lightBoost: 1 + awakeningEnergy * 0.18 + physicalEnvelope * 0.34 + bellCurve(0.84, 0.92, 1.0, t) * 0.28,
  };
}

/**
 * Modular Evolution Style Registry
 * ----------------------------------------------------------------------------
 * Each evolution style combines a distinct 3D GLSL surface propagation shader
 * (`shaderStyleIndex`) with bespoke 5-phase physical ring kinematics.
 * You can customize or add new evolution choreographies here independently.
 */
export const EVOLUTION_STYLE_MODULES: Record<
  EvolutionStyleId,
  EvolutionStyleModule
> = {
  "liquid-mercury": {
    id: "liquid-mercury",
    shaderStyleIndex: 0,
    label: "Liquid Metal Flow",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 0.85,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.32,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.055,
        extraGroupYaw: smootherstep(0.08, 0.92, b.t) * Math.PI * 0.65,
        extraGroupPitch: Math.sin(b.t * Math.PI * 2) * b.physicalEnvelope * 0.18,
        extraRingATilt: Math.sin(b.t * Math.PI) * 0.16,
        extraRingBTilt: -Math.sin(b.t * Math.PI) * 0.16,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ,
        lightBoost: b.lightBoost,
        innerRingReveal: smootherstep(0.35, 0.82, b.t),
      };
    },
  },

  "crystalline-growth": {
    id: "crystalline-growth",
    shaderStyleIndex: 1,
    label: "Faceted Crystal Accretion",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 1.0,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.42,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.068,
        extraGroupYaw: smootherstep(0.1, 0.9, b.t) * Math.PI * 0.5,
        extraGroupPitch: b.physicalEnvelope * 0.22,
        extraRingATilt: b.physicalEnvelope * 0.22,
        extraRingBTilt: -b.physicalEnvelope * 0.22,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ * 1.1,
        lightBoost: b.lightBoost * 1.06,
        innerRingReveal: smootherstep(0.3, 0.78, b.t),
      };
    },
  },

  "thermal-oxidation": {
    id: "thermal-oxidation",
    shaderStyleIndex: 2,
    label: "Controlled Thermal Tempering",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy * 1.2,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 0.45,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.26,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.042,
        extraGroupYaw: smootherstep(0.05, 0.94, b.t) * Math.PI * 0.75,
        extraGroupPitch: -b.physicalEnvelope * 0.16,
        extraRingATilt: Math.sin(b.t * Math.PI * 2) * 0.12,
        extraRingBTilt: -Math.sin(b.t * Math.PI * 2) * 0.12,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ * 0.9,
        lightBoost: b.lightBoost,
        innerRingReveal: smootherstep(0.4, 0.85, b.t),
      };
    },
  },

  "dissolve-reconstruct": {
    id: "dissolve-reconstruct",
    shaderStyleIndex: 3,
    label: "Cellular Alloy Reconstruction",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 1.1,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.48,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.075,
        extraGroupYaw: smootherstep(0.12, 0.88, b.t) * Math.PI * 0.8,
        extraGroupPitch: Math.cos(b.t * Math.PI * 2) * b.physicalEnvelope * 0.15,
        extraRingATilt: b.physicalEnvelope * 0.26,
        extraRingBTilt: -b.physicalEnvelope * 0.26,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ * 1.15,
        lightBoost: b.lightBoost * 1.05,
        innerRingReveal: smootherstep(0.38, 0.82, b.t),
      };
    },
  },

  "precision-assembly": {
    id: "precision-assembly",
    shaderStyleIndex: 4,
    label: "Precision Mechanical Re-Locking",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      // Clean architectural separation, counter-index rotation, and crisp detent lock
      const detent = bellCurve(0.2, 0.48, 0.78, b.t);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: detent * 0.6,
        revealSweep: b.revealSweep,
        ringSeparationZ: detent * 0.52,
        sculptureScaleMultiplier: 1 + detent * 0.06,
        extraGroupYaw: smootherstep(0.14, 0.84, b.t) * Math.PI,
        extraGroupPitch: detent * 0.2,
        extraRingATilt: detent * 0.32,
        extraRingBTilt: -detent * 0.32,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ,
        lightBoost: b.lightBoost,
        innerRingReveal: smootherstep(0.42, 0.8, b.t),
      };
    },
  },

  "iridescent-wave": {
    id: "iridescent-wave",
    shaderStyleIndex: 5,
    label: "Dichroic Light Emergence",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 0.65,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.3,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.05,
        extraGroupYaw: smootherstep(0.06, 0.94, b.t) * Math.PI * 0.9,
        extraGroupPitch: Math.sin(b.t * Math.PI * 3) * b.physicalEnvelope * 0.14,
        extraRingATilt: Math.sin(b.t * Math.PI) * 0.18,
        extraRingBTilt: -Math.sin(b.t * Math.PI) * 0.18,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ,
        lightBoost: b.lightBoost * 1.08,
        innerRingReveal: smootherstep(0.35, 0.8, b.t),
      };
    },
  },

  "obsidian-core-reveal": {
    id: "obsidian-core-reveal",
    shaderStyleIndex: 6,
    label: "Reflective Core Unveiling",
    evaluateFrame: (tNorm) => {
      const b = buildStandardFivePhaseBase(tNorm);
      return {
        phase: b.phase,
        overallProgress: b.t,
        awakeningEnergy: b.awakeningEnergy,
        shaderWaveProgress: b.shaderWaveProgress,
        morphIntensity: b.physicalEnvelope * 0.72,
        revealSweep: b.revealSweep,
        ringSeparationZ: b.physicalEnvelope * 0.36,
        sculptureScaleMultiplier: 1 + b.physicalEnvelope * 0.058,
        extraGroupYaw: smootherstep(0.1, 0.9, b.t) * Math.PI * 0.6,
        extraGroupPitch: -b.physicalEnvelope * 0.21,
        extraRingATilt: -b.physicalEnvelope * 0.2,
        extraRingBTilt: b.physicalEnvelope * 0.2,
        cameraDollyOffsetZ: b.cameraDollyOffsetZ,
        lightBoost: b.lightBoost * 1.06,
        innerRingReveal: smootherstep(0.36, 0.82, b.t),
      };
    },
  },

  "sovereign-anniversary": {
    id: "sovereign-anniversary",
    shaderStyleIndex: 7,
    label: "Sovereign Annual Grand Evolution",
    evaluateFrame: (tNorm) => {
      const t = Math.min(1, Math.max(0, tNorm));
      const phase = resolvePhaseName(t);
      const awakeningEnergy = bellCurve(0.0, 0.15, 0.4, t) * 1.25;
      const shaderWaveProgress = smootherstep(0.12, 0.84, t);
      const grandExpansion = bellCurve(0.2, 0.52, 0.85, t);
      const revealLocal = smoothstep(0.82, 0.99, t);
      const revealSweep = t >= 0.81 ? -0.6 + revealLocal * 2.3 : -1.0;

      return {
        phase,
        overallProgress: t,
        awakeningEnergy,
        shaderWaveProgress,
        morphIntensity: grandExpansion * 0.95,
        revealSweep,
        ringSeparationZ: grandExpansion * 0.58,
        sculptureScaleMultiplier: 1 + grandExpansion * 0.088,
        // Full majestic 180° sculptural turn revealing the newly formed inner sovereign crystal ring
        extraGroupYaw: smootherstep(0.08, 0.92, t) * Math.PI,
        extraGroupPitch: Math.sin(t * Math.PI * 2) * grandExpansion * 0.24,
        extraRingATilt: grandExpansion * 0.28,
        extraRingBTilt: -grandExpansion * 0.28,
        cameraDollyOffsetZ:
          grandExpansion * 0.65 + bellCurve(0.82, 0.92, 1.0, t) * -0.34,
        lightBoost:
          1 +
          awakeningEnergy * 0.22 +
          grandExpansion * 0.42 +
          bellCurve(0.83, 0.92, 1.0, t) * 0.35,
        // Smooth emergence of the 3rd inner sovereign ring during Phase 3
        innerRingReveal: smootherstep(0.28, 0.76, t),
      };
    },
  },
};

export const IDLE_EVOLUTION_FRAME: EvolutionFrameKinematics = {
  phase: "idle",
  overallProgress: 1,
  awakeningEnergy: 0,
  shaderWaveProgress: 1,
  morphIntensity: 0,
  revealSweep: -1,
  ringSeparationZ: 0,
  sculptureScaleMultiplier: 1,
  extraGroupYaw: 0,
  extraGroupPitch: 0,
  extraRingATilt: 0,
  extraRingBTilt: 0,
  cameraDollyOffsetZ: 0,
  lightBoost: 1,
  innerRingReveal: 1,
};
