import type {
  EvolutionStyleId,
  SculptureEdition,
} from "@/editions/types";

/**
 * Curated Master Material Archetypes
 * ----------------------------------------------------------------------------
 * Each archetype defines a complete physically-based studio identity:
 * primary/secondary alloys, roughness, clearcoat, iridescence, studio lighting,
 * shadow weight, kinetic suspension rhythm, and modular evolution choreography.
 */
export const MATERIAL_EDITION_PRESETS: Record<string, SculptureEdition> = {
  "brushed-titanium": {
    id: "brushed-titanium",
    name: "Grade-5 Brushed Titanium",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#BCC5CB",
      attenuationOrSheenColor: "#F0F2F4",
      metalness: 0.92,
      roughness: 0.25,
      clearcoat: 0.18,
      clearcoatRoughness: 0.24,
      iridescence: 0.04,
      iridescenceIOR: 1.3,
      envMapIntensity: 1.28,
      bumpScale: 0.0034,
      grainStyle: "brushed-fine",
    },
    secondaryMaterial: {
      color: "#8E99A0",
      attenuationOrSheenColor: "#C6CDD2",
      metalness: 0.94,
      roughness: 0.3,
      clearcoat: 0.14,
      clearcoatRoughness: 0.28,
      iridescence: 0.03,
      iridescenceIOR: 1.3,
      envMapIntensity: 1.18,
      bumpScale: 0.0038,
      grainStyle: "brushed-fine",
    },
    lighting: {
      keyColor: "#F0F2F4",
      keyIntensity: 1.75,
      rimColor: "#C6CDD2",
      rimIntensity: 1.25,
      fillColor: "#6E7A82",
      fillIntensity: 0.48,
      pointerLightColor: "#F5F7F9",
      pointerLightIntensity: 2.3,
      exposure: 1.08,
    },
    atmosphere: {
      centerGlowHex: "#30383D",
      centerGlowAlpha: 0.28,
      shadowOpacity: 0.62,
    },
    kinematics: {
      orbitSpeed: 0.17,
      yawAmplitude: 0.56,
      pitchAmplitude: 0.24,
      independentPulseSpeed: 0.34,
      floatAmplitude: 0.11,
    },
    evolutionStyle: "liquid-mercury",
    evolutionDurationMs: 7200,
    evolutionEdgeColor: "#E8EEF2",
  },

  "obsidian-chrome": {
    id: "obsidian-chrome",
    name: "Obsidian Mirror Chrome",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#4B5258",
      attenuationOrSheenColor: "#D8E0E6",
      metalness: 0.98,
      roughness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.06,
      iridescence: 0.08,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.68,
      bumpScale: 0.0008,
      grainStyle: "mirror-polish",
    },
    secondaryMaterial: {
      color: "#292E33",
      attenuationOrSheenColor: "#9BA6AE",
      metalness: 0.97,
      roughness: 0.13,
      clearcoat: 0.55,
      clearcoatRoughness: 0.09,
      iridescence: 0.06,
      iridescenceIOR: 1.4,
      envMapIntensity: 1.52,
      bumpScale: 0.001,
      grainStyle: "mirror-polish",
    },
    lighting: {
      keyColor: "#F2F5F8",
      keyIntensity: 2.05,
      rimColor: "#B8C4CC",
      rimIntensity: 1.55,
      fillColor: "#3D464E",
      fillIntensity: 0.42,
      pointerLightColor: "#FFFFFF",
      pointerLightIntensity: 2.6,
      exposure: 1.12,
    },
    atmosphere: {
      centerGlowHex: "#1E2429",
      centerGlowAlpha: 0.32,
      shadowOpacity: 0.72,
    },
    kinematics: {
      orbitSpeed: 0.15,
      yawAmplitude: 0.62,
      pitchAmplitude: 0.22,
      independentPulseSpeed: 0.29,
      floatAmplitude: 0.09,
    },
    evolutionStyle: "obsidian-core-reveal",
    evolutionDurationMs: 7400,
    evolutionEdgeColor: "#CFD9E0",
  },

  "pearl-platinum": {
    id: "pearl-platinum",
    name: "Satin Pearl Platinum",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#DCE0E3",
      attenuationOrSheenColor: "#FFFFFF",
      metalness: 0.88,
      roughness: 0.19,
      clearcoat: 0.42,
      clearcoatRoughness: 0.16,
      iridescence: 0.16,
      iridescenceIOR: 1.36,
      envMapIntensity: 1.38,
      bumpScale: 0.002,
      grainStyle: "satin-bead",
    },
    secondaryMaterial: {
      color: "#AEB6BC",
      attenuationOrSheenColor: "#E8ECEF",
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.32,
      clearcoatRoughness: 0.2,
      iridescence: 0.12,
      iridescenceIOR: 1.34,
      envMapIntensity: 1.25,
      bumpScale: 0.0024,
      grainStyle: "satin-bead",
    },
    lighting: {
      keyColor: "#FAFBFD",
      keyIntensity: 1.65,
      rimColor: "#DCE3E8",
      rimIntensity: 1.32,
      fillColor: "#78828A",
      fillIntensity: 0.5,
      pointerLightColor: "#FFFFFF",
      pointerLightIntensity: 2.1,
      exposure: 1.04,
    },
    atmosphere: {
      centerGlowHex: "#363E45",
      centerGlowAlpha: 0.26,
      shadowOpacity: 0.58,
    },
    kinematics: {
      orbitSpeed: 0.18,
      yawAmplitude: 0.54,
      pitchAmplitude: 0.26,
      independentPulseSpeed: 0.36,
      floatAmplitude: 0.12,
    },
    evolutionStyle: "precision-assembly",
    evolutionDurationMs: 7200,
    evolutionEdgeColor: "#F4F7FA",
  },

  "champagne-alloy": {
    id: "champagne-alloy",
    name: "Pale Champagne Silver-Gold",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#C8BA9E",
      attenuationOrSheenColor: "#F2E9D8",
      metalness: 0.93,
      roughness: 0.21,
      clearcoat: 0.24,
      clearcoatRoughness: 0.2,
      iridescence: 0.05,
      iridescenceIOR: 1.32,
      envMapIntensity: 1.34,
      bumpScale: 0.0028,
      grainStyle: "brushed-fine",
    },
    secondaryMaterial: {
      color: "#8C8270",
      attenuationOrSheenColor: "#D6CBB4",
      metalness: 0.94,
      roughness: 0.28,
      clearcoat: 0.18,
      clearcoatRoughness: 0.25,
      iridescence: 0.04,
      iridescenceIOR: 1.3,
      envMapIntensity: 1.2,
      bumpScale: 0.0032,
      grainStyle: "brushed-fine",
    },
    lighting: {
      keyColor: "#F7F2E8",
      keyIntensity: 1.72,
      rimColor: "#DED4C1",
      rimIntensity: 1.28,
      fillColor: "#6B6458",
      fillIntensity: 0.45,
      pointerLightColor: "#FAF5EB",
      pointerLightIntensity: 2.25,
      exposure: 1.06,
    },
    atmosphere: {
      centerGlowHex: "#332F29",
      centerGlowAlpha: 0.24,
      shadowOpacity: 0.64,
    },
    kinematics: {
      orbitSpeed: 0.16,
      yawAmplitude: 0.58,
      pitchAmplitude: 0.23,
      independentPulseSpeed: 0.32,
      floatAmplitude: 0.11,
    },
    evolutionStyle: "liquid-mercury",
    evolutionDurationMs: 7300,
    evolutionEdgeColor: "#EFE3C8",
  },

  "rose-titanium": {
    id: "rose-titanium",
    name: "Brushed Rose-Gold Titanium",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#C4A39B",
      attenuationOrSheenColor: "#F0DDD8",
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.28,
      clearcoatRoughness: 0.19,
      iridescence: 0.08,
      iridescenceIOR: 1.38,
      envMapIntensity: 1.35,
      bumpScale: 0.003,
      grainStyle: "fluted-silk",
    },
    secondaryMaterial: {
      color: "#856E69",
      attenuationOrSheenColor: "#CCAFA8",
      metalness: 0.94,
      roughness: 0.29,
      clearcoat: 0.2,
      clearcoatRoughness: 0.24,
      iridescence: 0.06,
      iridescenceIOR: 1.35,
      envMapIntensity: 1.22,
      bumpScale: 0.0034,
      grainStyle: "fluted-silk",
    },
    lighting: {
      keyColor: "#F8EEEC",
      keyIntensity: 1.76,
      rimColor: "#DFC7C1",
      rimIntensity: 1.3,
      fillColor: "#665450",
      fillIntensity: 0.46,
      pointerLightColor: "#FFF3F0",
      pointerLightIntensity: 2.3,
      exposure: 1.07,
    },
    atmosphere: {
      centerGlowHex: "#362A28",
      centerGlowAlpha: 0.25,
      shadowOpacity: 0.64,
    },
    kinematics: {
      orbitSpeed: 0.17,
      yawAmplitude: 0.55,
      pitchAmplitude: 0.25,
      independentPulseSpeed: 0.35,
      floatAmplitude: 0.12,
    },
    evolutionStyle: "thermal-oxidation",
    evolutionDurationMs: 7500,
    evolutionEdgeColor: "#F2D2C9",
  },

  "sapphire-titanium": {
    id: "sapphire-titanium",
    name: "Midnight Sapphire PVD Titanium",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#6C8299",
      attenuationOrSheenColor: "#C8DCF0",
      metalness: 0.93,
      roughness: 0.18,
      clearcoat: 0.48,
      clearcoatRoughness: 0.14,
      iridescence: 0.22,
      iridescenceIOR: 1.48,
      envMapIntensity: 1.46,
      bumpScale: 0.0025,
      grainStyle: "brushed-fine",
    },
    secondaryMaterial: {
      color: "#3F4F61",
      attenuationOrSheenColor: "#9AB2C9",
      metalness: 0.95,
      roughness: 0.25,
      clearcoat: 0.36,
      clearcoatRoughness: 0.18,
      iridescence: 0.18,
      iridescenceIOR: 1.44,
      envMapIntensity: 1.32,
      bumpScale: 0.0028,
      grainStyle: "brushed-fine",
    },
    lighting: {
      keyColor: "#EBF3FA",
      keyIntensity: 1.85,
      rimColor: "#B3CBE0",
      rimIntensity: 1.42,
      fillColor: "#425466",
      fillIntensity: 0.5,
      pointerLightColor: "#E8F4FF",
      pointerLightIntensity: 2.4,
      exposure: 1.1,
    },
    atmosphere: {
      centerGlowHex: "#1E2B38",
      centerGlowAlpha: 0.3,
      shadowOpacity: 0.66,
    },
    kinematics: {
      orbitSpeed: 0.16,
      yawAmplitude: 0.6,
      pitchAmplitude: 0.24,
      independentPulseSpeed: 0.31,
      floatAmplitude: 0.11,
    },
    evolutionStyle: "thermal-oxidation",
    evolutionDurationMs: 7400,
    evolutionEdgeColor: "#B8DCFF",
  },

  "emerald-alloy": {
    id: "emerald-alloy",
    name: "Verdigris Emerald PVD Metal",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#6A877D",
      attenuationOrSheenColor: "#C9E3DA",
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.45,
      clearcoatRoughness: 0.15,
      iridescence: 0.18,
      iridescenceIOR: 1.42,
      envMapIntensity: 1.44,
      bumpScale: 0.0026,
      grainStyle: "satin-bead",
    },
    secondaryMaterial: {
      color: "#3D524B",
      attenuationOrSheenColor: "#94B3A8",
      metalness: 0.94,
      roughness: 0.26,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
      iridescence: 0.14,
      iridescenceIOR: 1.4,
      envMapIntensity: 1.3,
      bumpScale: 0.003,
      grainStyle: "satin-bead",
    },
    lighting: {
      keyColor: "#EDF7F3",
      keyIntensity: 1.82,
      rimColor: "#B5D4C9",
      rimIntensity: 1.38,
      fillColor: "#425951",
      fillIntensity: 0.48,
      pointerLightColor: "#E8FAF4",
      pointerLightIntensity: 2.35,
      exposure: 1.09,
    },
    atmosphere: {
      centerGlowHex: "#1D2E28",
      centerGlowAlpha: 0.28,
      shadowOpacity: 0.66,
    },
    kinematics: {
      orbitSpeed: 0.17,
      yawAmplitude: 0.57,
      pitchAmplitude: 0.25,
      independentPulseSpeed: 0.33,
      floatAmplitude: 0.11,
    },
    evolutionStyle: "crystalline-growth",
    evolutionDurationMs: 7600,
    evolutionEdgeColor: "#BEEAD9",
  },

  "amethyst-alloy": {
    id: "amethyst-alloy",
    name: "Smoked Amethyst Titanium",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#867A94",
      attenuationOrSheenColor: "#DFD5EC",
      metalness: 0.92,
      roughness: 0.19,
      clearcoat: 0.46,
      clearcoatRoughness: 0.15,
      iridescence: 0.26,
      iridescenceIOR: 1.52,
      envMapIntensity: 1.45,
      bumpScale: 0.0024,
      grainStyle: "fluted-silk",
    },
    secondaryMaterial: {
      color: "#50475C",
      attenuationOrSheenColor: "#B0A3C2",
      metalness: 0.94,
      roughness: 0.26,
      clearcoat: 0.34,
      clearcoatRoughness: 0.2,
      iridescence: 0.2,
      iridescenceIOR: 1.48,
      envMapIntensity: 1.3,
      bumpScale: 0.0028,
      grainStyle: "fluted-silk",
    },
    lighting: {
      keyColor: "#F4EFFA",
      keyIntensity: 1.84,
      rimColor: "#CEC2DE",
      rimIntensity: 1.38,
      fillColor: "#544A61",
      fillIntensity: 0.48,
      pointerLightColor: "#F6F0FF",
      pointerLightIntensity: 2.35,
      exposure: 1.09,
    },
    atmosphere: {
      centerGlowHex: "#282230",
      centerGlowAlpha: 0.28,
      shadowOpacity: 0.66,
    },
    kinematics: {
      orbitSpeed: 0.16,
      yawAmplitude: 0.58,
      pitchAmplitude: 0.24,
      independentPulseSpeed: 0.34,
      floatAmplitude: 0.12,
    },
    evolutionStyle: "dissolve-reconstruct",
    evolutionDurationMs: 7600,
    evolutionEdgeColor: "#DFD0F5",
  },

  "crimson-chrome": {
    id: "crimson-chrome",
    name: "Deep Garnet Chrome",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#8F656A",
      attenuationOrSheenColor: "#E8C8CC",
      metalness: 0.95,
      roughness: 0.14,
      clearcoat: 0.58,
      clearcoatRoughness: 0.1,
      iridescence: 0.14,
      iridescenceIOR: 1.42,
      envMapIntensity: 1.54,
      bumpScale: 0.0016,
      grainStyle: "mirror-polish",
    },
    secondaryMaterial: {
      color: "#52383B",
      attenuationOrSheenColor: "#B89499",
      metalness: 0.96,
      roughness: 0.2,
      clearcoat: 0.46,
      clearcoatRoughness: 0.14,
      iridescence: 0.1,
      iridescenceIOR: 1.38,
      envMapIntensity: 1.38,
      bumpScale: 0.002,
      grainStyle: "mirror-polish",
    },
    lighting: {
      keyColor: "#FAF0F1",
      keyIntensity: 1.9,
      rimColor: "#DBBEC2",
      rimIntensity: 1.44,
      fillColor: "#5E4246",
      fillIntensity: 0.46,
      pointerLightColor: "#FFF0F2",
      pointerLightIntensity: 2.45,
      exposure: 1.1,
    },
    atmosphere: {
      centerGlowHex: "#301E21",
      centerGlowAlpha: 0.28,
      shadowOpacity: 0.68,
    },
    kinematics: {
      orbitSpeed: 0.17,
      yawAmplitude: 0.59,
      pitchAmplitude: 0.23,
      independentPulseSpeed: 0.32,
      floatAmplitude: 0.1,
    },
    evolutionStyle: "obsidian-core-reveal",
    evolutionDurationMs: 7500,
    evolutionEdgeColor: "#F2C4CA",
  },

  "copper-bronze": {
    id: "copper-bronze",
    name: "Architectural Smoked Bronze",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#A8846D",
      attenuationOrSheenColor: "#EBD5C5",
      metalness: 0.93,
      roughness: 0.24,
      clearcoat: 0.26,
      clearcoatRoughness: 0.22,
      iridescence: 0.09,
      iridescenceIOR: 1.36,
      envMapIntensity: 1.36,
      bumpScale: 0.0035,
      grainStyle: "brushed-fine",
    },
    secondaryMaterial: {
      color: "#695244",
      attenuationOrSheenColor: "#BFA08C",
      metalness: 0.94,
      roughness: 0.31,
      clearcoat: 0.18,
      clearcoatRoughness: 0.26,
      iridescence: 0.07,
      iridescenceIOR: 1.34,
      envMapIntensity: 1.22,
      bumpScale: 0.0038,
      grainStyle: "brushed-fine",
    },
    lighting: {
      keyColor: "#F7EFE8",
      keyIntensity: 1.78,
      rimColor: "#D9C3B4",
      rimIntensity: 1.32,
      fillColor: "#5C493E",
      fillIntensity: 0.46,
      pointerLightColor: "#FFF4EC",
      pointerLightIntensity: 2.3,
      exposure: 1.07,
    },
    atmosphere: {
      centerGlowHex: "#302620",
      centerGlowAlpha: 0.26,
      shadowOpacity: 0.65,
    },
    kinematics: {
      orbitSpeed: 0.15,
      yawAmplitude: 0.55,
      pitchAmplitude: 0.24,
      independentPulseSpeed: 0.3,
      floatAmplitude: 0.1,
    },
    evolutionStyle: "dissolve-reconstruct",
    evolutionDurationMs: 7400,
    evolutionEdgeColor: "#F0CFB6",
  },

  "iridescent-titanium": {
    id: "iridescent-titanium",
    name: "Dichroic PVD Iridescent Titanium",
    hasInnerSovereignRing: false,
    primaryMaterial: {
      color: "#9AA5B0",
      attenuationOrSheenColor: "#E6EEF5",
      metalness: 0.91,
      roughness: 0.15,
      clearcoat: 0.62,
      clearcoatRoughness: 0.1,
      iridescence: 0.78,
      iridescenceIOR: 1.68,
      envMapIntensity: 1.52,
      bumpScale: 0.002,
      grainStyle: "fluted-silk",
    },
    secondaryMaterial: {
      color: "#68737D",
      attenuationOrSheenColor: "#BFCAD4",
      metalness: 0.93,
      roughness: 0.21,
      clearcoat: 0.52,
      clearcoatRoughness: 0.14,
      iridescence: 0.66,
      iridescenceIOR: 1.58,
      envMapIntensity: 1.38,
      bumpScale: 0.0024,
      grainStyle: "fluted-silk",
    },
    lighting: {
      keyColor: "#F5F8FC",
      keyIntensity: 1.88,
      rimColor: "#D0DCE8",
      rimIntensity: 1.45,
      fillColor: "#5C6873",
      fillIntensity: 0.5,
      pointerLightColor: "#FFFFFF",
      pointerLightIntensity: 2.5,
      exposure: 1.1,
    },
    atmosphere: {
      centerGlowHex: "#273038",
      centerGlowAlpha: 0.29,
      shadowOpacity: 0.64,
    },
    kinematics: {
      orbitSpeed: 0.18,
      yawAmplitude: 0.62,
      pitchAmplitude: 0.26,
      independentPulseSpeed: 0.37,
      floatAmplitude: 0.12,
    },
    evolutionStyle: "iridescent-wave",
    evolutionDurationMs: 7600,
    evolutionEdgeColor: "#DCEEFF",
  },

  "anniversary-diamond-crystal": {
    id: "anniversary-diamond-crystal",
    name: "Sovereign Platinum & Diamond Crystal",
    hasInnerSovereignRing: true,
    primaryMaterial: {
      color: "#E3E7EB",
      attenuationOrSheenColor: "#FFFFFF",
      metalness: 0.91,
      roughness: 0.11,
      clearcoat: 0.85,
      clearcoatRoughness: 0.05,
      iridescence: 0.34,
      iridescenceIOR: 1.85,
      envMapIntensity: 1.72,
      bumpScale: 0.0014,
      grainStyle: "crystalline-faceted",
    },
    secondaryMaterial: {
      color: "#9AA3AB",
      attenuationOrSheenColor: "#E8EEF2",
      metalness: 0.95,
      roughness: 0.17,
      clearcoat: 0.68,
      clearcoatRoughness: 0.08,
      iridescence: 0.26,
      iridescenceIOR: 1.72,
      envMapIntensity: 1.56,
      bumpScale: 0.0018,
      grainStyle: "brushed-fine",
    },
    innerRingMaterial: {
      color: "#F4F7FA",
      attenuationOrSheenColor: "#FFFFFF",
      metalness: 0.38,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: 0.58,
      iridescenceIOR: 2.15,
      envMapIntensity: 1.95,
      bumpScale: 0.001,
      grainStyle: "crystalline-faceted",
    },
    lighting: {
      keyColor: "#FFFFFF",
      keyIntensity: 2.05,
      rimColor: "#DFE7EE",
      rimIntensity: 1.62,
      fillColor: "#75808A",
      fillIntensity: 0.54,
      pointerLightColor: "#FFFFFF",
      pointerLightIntensity: 2.75,
      exposure: 1.14,
    },
    atmosphere: {
      centerGlowHex: "#323B42",
      centerGlowAlpha: 0.33,
      shadowOpacity: 0.68,
    },
    kinematics: {
      orbitSpeed: 0.19,
      yawAmplitude: 0.64,
      pitchAmplitude: 0.27,
      independentPulseSpeed: 0.38,
      floatAmplitude: 0.13,
    },
    evolutionStyle: "sovereign-anniversary",
    evolutionDurationMs: 9400,
    evolutionEdgeColor: "#FFFFFF",
  },
};

/**
 * Explicit Milestone Edition Overrides (`YYYY-MM`)
 * ----------------------------------------------------------------------------
 * Customize or pin any specific monthsary or annual anniversary here.
 * Any `YYYY-MM` not listed here receives a deterministic, non-repeating
 * edition synthesized uniquely for that exact `(year, month)` coordinate.
 */
export const EXPLICIT_MILESTONE_EDITIONS: Record<string, SculptureEdition> = {
  "2026-10": {
    ...MATERIAL_EDITION_PRESETS["anniversary-diamond-crystal"],
    id: "2026-10",
    milestoneKey: "2026-10",
    name: "October 2026 · Sovereign Platinum & Crystal Anniversary",
  },
  "2026-11": {
    ...MATERIAL_EDITION_PRESETS["obsidian-chrome"],
    id: "2026-11",
    milestoneKey: "2026-11",
    name: "November 2026 · Obsidian Mirror Chrome",
  },
  "2026-12": {
    ...MATERIAL_EDITION_PRESETS["brushed-titanium"],
    id: "2026-12",
    milestoneKey: "2026-12",
    name: "December 2026 · Grade-5 Brushed Titanium",
  },
  "2027-01": {
    ...MATERIAL_EDITION_PRESETS["pearl-platinum"],
    id: "2027-01",
    milestoneKey: "2027-01",
    name: "January 2027 · Satin Pearl Platinum",
  },
  "2027-02": {
    ...MATERIAL_EDITION_PRESETS["crimson-chrome"],
    id: "2027-02",
    milestoneKey: "2027-02",
    name: "February 2027 · Deep Garnet Chrome",
  },
  "2027-03": {
    ...MATERIAL_EDITION_PRESETS["emerald-alloy"],
    id: "2027-03",
    milestoneKey: "2027-03",
    name: "March 2027 · Verdigris Emerald Metal",
  },
  "2027-04": {
    ...MATERIAL_EDITION_PRESETS["sapphire-titanium"],
    id: "2027-04",
    milestoneKey: "2027-04",
    name: "April 2027 · Midnight Sapphire Titanium",
  },
  "2027-05": {
    ...MATERIAL_EDITION_PRESETS["rose-titanium"],
    id: "2027-05",
    milestoneKey: "2027-05",
    name: "May 2027 · Brushed Rose-Gold Titanium",
  },
  "2027-06": {
    ...MATERIAL_EDITION_PRESETS["iridescent-titanium"],
    id: "2027-06",
    milestoneKey: "2027-06",
    name: "June 2027 · Dichroic PVD Titanium",
  },
  "2027-07": {
    ...MATERIAL_EDITION_PRESETS["copper-bronze"],
    id: "2027-07",
    milestoneKey: "2027-07",
    name: "July 2027 · Architectural Smoked Bronze",
  },
  "2027-08": {
    ...MATERIAL_EDITION_PRESETS["amethyst-alloy"],
    id: "2027-08",
    milestoneKey: "2027-08",
    name: "August 2027 · Smoked Amethyst Titanium",
  },
  "2027-09": {
    ...MATERIAL_EDITION_PRESETS["champagne-alloy"],
    id: "2027-09",
    milestoneKey: "2027-09",
    name: "September 2027 · Pale Champagne Silver-Gold",
  },
  "2027-10": {
    ...MATERIAL_EDITION_PRESETS["anniversary-diamond-crystal"],
    id: "2027-10",
    milestoneKey: "2027-10",
    name: "October 2027 · Celestial Diamond & Obsidian Anniversary",
    secondaryMaterial: {
      ...MATERIAL_EDITION_PRESETS["obsidian-chrome"].primaryMaterial,
      iridescence: 0.3,
      iridescenceIOR: 1.8,
    },
  },
};

const MONTHLY_EVOLUTION_ROTATION: EvolutionStyleId[] = [
  "liquid-mercury",
  "crystalline-growth",
  "thermal-oxidation",
  "dissolve-reconstruct",
  "precision-assembly",
  "iridescent-wave",
  "obsidian-core-reveal",
];

const ARCHETYPE_KEYS = [
  "brushed-titanium",
  "obsidian-chrome",
  "pearl-platinum",
  "champagne-alloy",
  "rose-titanium",
  "sapphire-titanium",
  "emerald-alloy",
  "amethyst-alloy",
  "crimson-chrome",
  "copper-bronze",
  "iridescent-titanium",
] as const;

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hp >= 0 && hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = l - c / 2;
  const toHex = (v: number) =>
    Math.round(Math.min(255, Math.max(0, (v + m) * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`.toUpperCase();
}

/**
 * Generates a unique, restrained luxury metallurgical edition for any `(year, month)`
 * without repeating a static 12-month cycle across years.
 */
export function resolveEditionForYearMonth(
  year: number,
  month: number,
  anniversaryMonth = 10
): SculptureEdition {
  const paddedMonth = month < 10 ? `0${month}` : `${month}`;
  const key = `${year}-${paddedMonth}`;

  if (EXPLICIT_MILESTONE_EDITIONS[key]) {
    return EXPLICIT_MILESTONE_EDITIONS[key];
  }

  // Annual Anniversary Priority (October) — unique per year
  if (month === anniversaryMonth) {
    const baseAnniv = MATERIAL_EDITION_PRESETS["anniversary-diamond-crystal"];
    const goldenYearOffset = ((year * 0.61803398875) % 1 + 1) % 1;
    const subtleHue = Math.round(goldenYearOffset * 360);
    return {
      ...baseAnniv,
      id: key,
      milestoneKey: key,
      name: `October ${year} · Sovereign Anniversary Edition`,
      primaryMaterial: {
        ...baseAnniv.primaryMaterial,
        color: hslToHex(subtleHue, 0.08, 0.88),
        iridescence: Number((0.28 + goldenYearOffset * 0.28).toFixed(2)),
      },
      secondaryMaterial: {
        ...baseAnniv.secondaryMaterial,
        color: hslToHex((subtleHue + 180) % 360, 0.1, 0.56),
      },
      evolutionStyle: "sovereign-anniversary",
      evolutionDurationMs: 9400,
    };
  }

  // Quasi-random golden-ratio sequence indexed by absolute month serial (never repeats every 12 months)
  const serialMonth = year * 12 + (month - 1);
  const phiA = ((serialMonth * 0.618033988749895) % 1 + 1) % 1;
  const phiB = ((serialMonth * 0.381966011250105 + year * 0.17) % 1 + 1) % 1;

  const basePresetKey =
    ARCHETYPE_KEYS[Math.floor(phiA * ARCHETYPE_KEYS.length) % ARCHETYPE_KEYS.length];
  const basePreset = MATERIAL_EDITION_PRESETS[basePresetKey];

  const hue = Math.round(phiB * 360);
  const saturation = 0.04 + (serialMonth % 5) * 0.025; // Restrained luxury saturation (4% - 14%)
  const primaryLightness = 0.56 + (phiA * 0.24);
  const secondaryLightness = Math.max(0.24, primaryLightness - 0.21);

  const evolutionStyle =
    MONTHLY_EVOLUTION_ROTATION[
      (serialMonth * 3 + year) % MONTHLY_EVOLUTION_ROTATION.length
    ];

  return {
    ...basePreset,
    id: key,
    milestoneKey: key,
    name: `Edition ${key} · Bespoke Alloy`,
    primaryMaterial: {
      ...basePreset.primaryMaterial,
      color: hslToHex(hue, saturation, primaryLightness),
      roughness: Number((0.11 + phiB * 0.2).toFixed(2)),
      iridescence: Number((0.05 + phiA * 0.35).toFixed(2)),
    },
    secondaryMaterial: {
      ...basePreset.secondaryMaterial,
      color: hslToHex((hue + 24) % 360, saturation * 0.9, secondaryLightness),
      roughness: Number((0.16 + phiB * 0.2).toFixed(2)),
    },
    evolutionStyle,
    evolutionDurationMs: 7200 + (serialMonth % 4) * 250,
    evolutionEdgeColor: hslToHex(hue, Math.min(0.28, saturation * 2), 0.88),
  };
}

export function getEditionByIdOrKey(
  idOrKey: string,
  anniversaryMonth = 10
): SculptureEdition | null {
  if (MATERIAL_EDITION_PRESETS[idOrKey]) {
    return MATERIAL_EDITION_PRESETS[idOrKey];
  }
  if (EXPLICIT_MILESTONE_EDITIONS[idOrKey]) {
    return EXPLICIT_MILESTONE_EDITIONS[idOrKey];
  }
  const match = /^(\d{4})-(\d{2})$/.exec(idOrKey);
  if (match) {
    const yr = Number.parseInt(match[1], 10);
    const mo = Number.parseInt(match[2], 10);
    if (mo >= 1 && mo <= 12) {
      return resolveEditionForYearMonth(yr, mo, anniversaryMonth);
    }
  }
  return null;
}
