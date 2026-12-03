export type EvolutionStyleId =
  | "liquid-mercury"
  | "crystalline-growth"
  | "thermal-oxidation"
  | "dissolve-reconstruct"
  | "precision-assembly"
  | "iridescent-wave"
  | "obsidian-core-reveal"
  | "sovereign-anniversary";

export type SurfaceGrainStyle =
  | "brushed-fine"
  | "mirror-polish"
  | "satin-bead"
  | "crystalline-faceted"
  | "fluted-silk";

export interface RingMaterialSpec {
  /** Base albedo hex color (linear/sRGB converted in Three.js). */
  color: string;
  /** Secondary grazing/sheen tint hex color. */
  attenuationOrSheenColor: string;
  /** Metalness [0..1]. Use high values (0.85-1.0) for alloys, lower (0.1-0.4) with transmission/clearcoat for crystal. */
  metalness: number;
  /** Surface micro-roughness [0.04..0.55]. */
  roughness: number;
  /** Protective clearcoat layer [0..1]. */
  clearcoat: number;
  /** Clearcoat roughness [0.02..0.4]. */
  clearcoatRoughness: number;
  /** Thin-film PVD iridescence [0..1]. */
  iridescence: number;
  /** Iridescence index of refraction [1.1..2.2]. */
  iridescenceIOR: number;
  /** Environment reflection multiplier [0.8..2.2]. */
  envMapIntensity: number;
  /** Micro-texture grain depth [0..0.008]. */
  bumpScale: number;
  /** Surface finish archetype. */
  grainStyle: SurfaceGrainStyle;
}

export interface EditionLightingSpec {
  /** Studio softbox top key color (hex). */
  keyColor: string;
  keyIntensity: number;
  /** Side rim light color (hex). */
  rimColor: string;
  rimIntensity: number;
  /** Subtle fill light color (hex). */
  fillColor: string;
  fillIntensity: number;
  /** Cursor-responsive highlight tint (hex). */
  pointerLightColor: string;
  pointerLightIntensity: number;
  /** Tone-mapping exposure [0.9..1.3]. */
  exposure: number;
}

export interface EditionAtmosphereSpec {
  /** Center radial studio glow color (rgba or hex). */
  centerGlowHex: string;
  /** Center glow opacity [0.12..0.38]. */
  centerGlowAlpha: number;
  /** Floor shadow opacity [0.35..0.78]. */
  shadowOpacity: number;
}

export interface EditionKinematicsSpec {
  /** Base orbital rotation speed in rad/sec (~0.12 - 0.24). */
  orbitSpeed: number;
  /** Multi-axis yaw swing amplitude in radians. */
  yawAmplitude: number;
  /** Multi-axis pitch swing amplitude in radians. */
  pitchAmplitude: number;
  /** Independent counter-breathing speed between Ring A and Ring B. */
  independentPulseSpeed: number;
  /** Vertical suspension floating amplitude in world units. */
  floatAmplitude: number;
}

export interface SculptureEdition {
  /** Unique identifier (e.g. "2026-12" or preset slug "obsidian-chrome"). */
  id: string;
  /** Optional milestone target match ("YYYY-MM") or milestone ordinal number. */
  milestoneKey?: string;
  ordinalOverride?: number;
  /** Human-readable luxury edition title. */
  name: string;
  /** Whether this edition activates the sovereign third inner sculptural ring (used on Anniversaries or special editions). */
  hasInnerSovereignRing: boolean;
  /** Primary ring (Ring A) PBR material specification. */
  primaryMaterial: RingMaterialSpec;
  /** Secondary ring (Ring B) PBR material specification. */
  secondaryMaterial: RingMaterialSpec;
  /** Optional third inner ring material (for October 3 Anniversary & crystal editions). */
  innerRingMaterial?: RingMaterialSpec;
  /** Studio lighting & reflection configuration. */
  lighting: EditionLightingSpec;
  /** Subtle dark background atmosphere & shadow tuning. */
  atmosphere: EditionAtmosphereSpec;
  /** Autonomous kinetic suspension parameters. */
  kinematics: EditionKinematicsSpec;
  /** Modular 5-phase evolution animation style used when evolving INTO this edition. */
  evolutionStyle: EvolutionStyleId;
  /** Total evolution choreography duration in milliseconds (default ~7200ms, anniversary ~9400ms). */
  evolutionDurationMs: number;
  /** Incandescent seam/edge accent color during Phase 2-4 material propagation. */
  evolutionEdgeColor: string;
}
