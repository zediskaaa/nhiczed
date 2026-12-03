export type EvolutionStyleId =
  | "liquid-metal-reconstruction"
  | "crystal-formation"
  | "obsidian-fracture"
  | "metallic-forging"
  | "diamond-crystallization"
  | "molecular-reassembly"
  | "thermal-oxidation"
  | "energy-infusion"
  | "surface-material-shedding"
  | "magnetic-fragment-reconstruction"
  | "precision-mechanical-assembly"
  | "iridescent-phase-transformation"
  | "metallic-fluid-solidification"
  | "light-driven-reconstruction"
  | "controlled-geometric-morphing";

export type SurfaceCraftsmanship =
  | "brushed-anisotropic"
  | "machined-grooves"
  | "damascus-folded"
  | "engraved-fluting"
  | "crystalline-facet"
  | "carbon-weave"
  | "hammered-meteorite"
  | "mirror-liquid";

export interface RingInlaySpec {
  /** Enables a precision-machined metallic accent inlay along the ribbon center ridge. */
  enabled: boolean;
  /** Inlay hex color. */
  color: string;
  /** Relative half-width of the inlay band along the ribbon profile [0.05..0.22]. */
  width: number;
  /** Roughness of the inlaid strip (typically ultra-polished 0.05-0.14). */
  roughness: number;
}

export interface RingMaterialSpec {
  /** Base metallic albedo hex color. */
  color: string;
  /** Secondary grazing/highlight tint hex color. */
  attenuationOrSheenColor: string;
  /** Metalness [0..1]. */
  metalness: number;
  /** Surface micro-roughness [0.04..0.52]. */
  roughness: number;
  /** Protective clearcoat layer [0..1]. */
  clearcoat: number;
  /** Clearcoat roughness [0.02..0.38]. */
  clearcoatRoughness: number;
  /** Thin-film PVD iridescence [0..1]. */
  iridescence: number;
  /** Iridescence index of refraction [1.1..2.25]. */
  iridescenceIOR: number;
  /** Environment reflection multiplier [0.9..2.2]. */
  envMapIntensity: number;
  /** Micro-texture bump relief depth [0.0005..0.007]. */
  bumpScale: number;
  /** Craftsmanship surface micro-geometry & shader pattern. */
  craftsmanship: SurfaceCraftsmanship;
  /** Optional recessed metallic inlay accent. */
  inlay: RingInlaySpec;
}

export interface EditionLightingSpec {
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  fillColor: string;
  fillIntensity: number;
  pointerLightColor: string;
  pointerLightIntensity: number;
  exposure: number;
}

export interface EditionAtmosphereSpec {
  centerGlowHex: string;
  centerGlowAlpha: number;
  shadowOpacity: number;
}

export interface EditionKinematicsSpec {
  orbitSpeed: number;
  yawAmplitude: number;
  pitchAmplitude: number;
  independentPulseSpeed: number;
  floatAmplitude: number;
}

export interface SculptureEdition {
  /** Unique identifier (e.g. "2026-12" or preset slug "obsidian-chrome"). */
  id: string;
  /** Underlying curated material preset slug (preserved across milestone instances). */
  presetId: string;
  milestoneKey?: string;
  ordinalOverride?: number;
  /** Collectible luxury edition name. */
  name: string;
  /** Concise accessible swatch label (e.g. "Emerald Chrome", "Sapphire"). */
  swatchLabel: string;
  /** Material family classification. */
  family: string;
  /**
   * Optional chronological month serial (`year * 12 + (month - 1)`) from which this edition
   * becomes eligible in future selection cycles without changing historical editions.
   */
  availableFromSerial?: number;
  /** Activates the third suspended sovereign crystal/platinum inner ring (Anniversaries & Sovereign editions). */
  hasInnerSovereignRing: boolean;
  primaryMaterial: RingMaterialSpec;
  secondaryMaterial: RingMaterialSpec;
  innerRingMaterial?: RingMaterialSpec;
  lighting: EditionLightingSpec;
  atmosphere: EditionAtmosphereSpec;
  kinematics: EditionKinematicsSpec;
  /** Assigned 6-phase cinematic evolution choreography style. */
  evolutionStyle: EvolutionStyleId;
  /** Evolution duration in ms (~7600ms monthly, ~9600ms annual anniversary). */
  evolutionDurationMs: number;
  /** Seam/energy propagation color during Phases 1-4. */
  evolutionEdgeColor: string;
  /** Controlled burst/shockwave accent color during Phase 5 Impact. */
  impactColor: string;
}
