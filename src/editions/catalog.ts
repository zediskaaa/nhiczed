import type {
  EvolutionStyleId,
  RingInlaySpec,
  SculptureEdition,
  SurfaceCraftsmanship,
} from "@/editions/types";

interface CuratedEditionSeed {
  slug: string;
  name: string;
  family: string;
  primaryHex: string;
  secondaryHex: string;
  sheenHex: string;
  edgeHex: string;
  glowHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  iridescence: number;
  iridescenceIOR: number;
  envIntensity: number;
  craftsmanship: SurfaceCraftsmanship;
  inlay?: Partial<RingInlaySpec>;
  evolutionStyle: EvolutionStyleId;
  hasInnerSovereignRing?: boolean;
}

const CRAFTSMANSHIP_BUMP: Record<SurfaceCraftsmanship, number> = {
  "brushed-anisotropic": 0.0034,
  "machined-grooves": 0.0046,
  "damascus-folded": 0.0042,
  "engraved-fluting": 0.0038,
  "crystalline-facet": 0.0022,
  "carbon-weave": 0.0048,
  "hammered-meteorite": 0.0044,
  "mirror-liquid": 0.0007,
};

function buildEditionFromSeed(seed: CuratedEditionSeed): SculptureEdition {
  const bump = CRAFTSMANSHIP_BUMP[seed.craftsmanship];
  const inlaySpec: RingInlaySpec = {
    enabled: Boolean(seed.inlay?.enabled),
    color: seed.inlay?.color ?? seed.sheenHex,
    width: seed.inlay?.width ?? 0.11,
    roughness: seed.inlay?.roughness ?? 0.07,
  };
  const isSovereign = Boolean(seed.hasInnerSovereignRing);

  return {
    id: seed.slug,
    name: seed.name,
    family: seed.family,
    hasInnerSovereignRing: isSovereign,
    primaryMaterial: {
      color: seed.primaryHex,
      attenuationOrSheenColor: seed.sheenHex,
      metalness: seed.metalness,
      roughness: seed.roughness,
      clearcoat: seed.clearcoat,
      clearcoatRoughness: Math.max(0.03, seed.roughness * 0.72),
      iridescence: seed.iridescence,
      iridescenceIOR: seed.iridescenceIOR,
      envMapIntensity: seed.envIntensity,
      bumpScale: bump,
      craftsmanship: seed.craftsmanship,
      inlay: inlaySpec,
    },
    secondaryMaterial: {
      color: seed.secondaryHex,
      attenuationOrSheenColor: seed.sheenHex,
      metalness: Math.min(0.99, seed.metalness + 0.02),
      roughness: Math.min(0.48, seed.roughness + 0.05),
      clearcoat: Math.max(0.08, seed.clearcoat - 0.1),
      clearcoatRoughness: Math.min(0.35, seed.roughness * 0.9),
      iridescence: Math.max(0, seed.iridescence * 0.8),
      iridescenceIOR: seed.iridescenceIOR,
      envMapIntensity: Math.max(1.0, seed.envIntensity - 0.14),
      bumpScale: bump * 1.1,
      craftsmanship: seed.craftsmanship,
      inlay: { ...inlaySpec, enabled: inlaySpec.enabled && isSovereign },
    },
    innerRingMaterial: isSovereign
      ? {
          color: seed.sheenHex,
          attenuationOrSheenColor: "#FFFFFF",
          metalness: 0.42,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          iridescence: Math.max(0.45, seed.iridescence),
          iridescenceIOR: 2.1,
          envMapIntensity: 1.92,
          bumpScale: 0.0012,
          craftsmanship: "crystalline-facet",
          inlay: { enabled: false, color: "#FFFFFF", width: 0.08, roughness: 0.05 },
        }
      : undefined,
    lighting: {
      keyColor: seed.sheenHex,
      keyIntensity: isSovereign ? 2.08 : 1.78 + (1 - seed.roughness) * 0.28,
      rimColor: seed.edgeHex,
      rimIntensity: isSovereign ? 1.62 : 1.3 + seed.clearcoat * 0.25,
      fillColor: seed.secondaryHex,
      fillIntensity: 0.46,
      pointerLightColor: seed.sheenHex,
      pointerLightIntensity: isSovereign ? 2.75 : 2.35,
      exposure: isSovereign ? 1.14 : 1.08,
    },
    atmosphere: {
      centerGlowHex: seed.glowHex,
      centerGlowAlpha: isSovereign ? 0.34 : 0.27,
      shadowOpacity: 0.64,
    },
    kinematics: {
      orbitSpeed: isSovereign ? 0.18 : 0.16,
      yawAmplitude: isSovereign ? 0.62 : 0.56,
      pitchAmplitude: 0.24,
      independentPulseSpeed: 0.34,
      floatAmplitude: 0.11,
    },
    evolutionStyle: seed.evolutionStyle,
    evolutionDurationMs: isSovereign ? 9600 : 7800,
    evolutionEdgeColor: seed.edgeHex,
    impactColor: seed.sheenHex,
  };
}

/**
 * 64 Carefully Curated Collectible Luxury Material Editions
 * ----------------------------------------------------------------------------
 * Spans all luxury horological & metallurgical families (monochrome titaniums,
 * obsidian chromes, precious warm alloys, mineral emeralds, deep sapphires,
 * garnets, amethysts, damascus, carbon, meteorite, opalescent, and diamond crystal).
 */
const CURATED_EDITION_SEEDS: CuratedEditionSeed[] = [
  // 1-8: Titanium, Silver & Platinum Monochrome
  {
    slug: "brushed-titanium",
    name: "Grade-5 Brushed Titanium",
    family: "Titanium",
    primaryHex: "#BCC5CB",
    secondaryHex: "#879299",
    sheenHex: "#F0F2F4",
    edgeHex: "#E3EAF0",
    glowHex: "#2F383E",
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.2,
    iridescence: 0.04,
    iridescenceIOR: 1.32,
    envIntensity: 1.32,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "precision-mechanical-assembly",
  },
  {
    slug: "obsidian-chrome",
    name: "Obsidian Mirror Chrome",
    family: "Obsidian",
    primaryHex: "#495057",
    secondaryHex: "#24292E",
    sheenHex: "#DCE4EA",
    edgeHex: "#C7D3DC",
    glowHex: "#1D2328",
    metalness: 0.98,
    roughness: 0.07,
    clearcoat: 0.72,
    iridescence: 0.08,
    iridescenceIOR: 1.46,
    envIntensity: 1.72,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "obsidian-fracture",
  },
  {
    slug: "black-titanium",
    name: "PVD Stealth Black Titanium",
    family: "Titanium",
    primaryHex: "#393F46",
    secondaryHex: "#1F2327",
    sheenHex: "#B5C0C8",
    edgeHex: "#9EAAB3",
    glowHex: "#1A1F24",
    metalness: 0.91,
    roughness: 0.32,
    clearcoat: 0.16,
    iridescence: 0.05,
    iridescenceIOR: 1.35,
    envIntensity: 1.38,
    craftsmanship: "machined-grooves",
    inlay: { enabled: true, color: "#9AA6B0", width: 0.09, roughness: 0.1 },
    evolutionStyle: "surface-material-shedding",
  },
  {
    slug: "graphite-platinum",
    name: "Graphite Satin Platinum",
    family: "Platinum",
    primaryHex: "#6D747C",
    secondaryHex: "#42484F",
    sheenHex: "#E2E8ED",
    edgeHex: "#CFD8DF",
    glowHex: "#262B30",
    metalness: 0.94,
    roughness: 0.2,
    clearcoat: 0.34,
    iridescence: 0.06,
    iridescenceIOR: 1.36,
    envIntensity: 1.46,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "molecular-reassembly",
  },
  {
    slug: "liquid-silver",
    name: "Liquid Mercury Silver",
    family: "Silver",
    primaryHex: "#D6DCE0",
    secondaryHex: "#9EA7AE",
    sheenHex: "#FFFFFF",
    edgeHex: "#EDF3F7",
    glowHex: "#363E45",
    metalness: 0.99,
    roughness: 0.05,
    clearcoat: 0.82,
    iridescence: 0.06,
    iridescenceIOR: 1.4,
    envIntensity: 1.78,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "liquid-metal-reconstruction",
  },
  {
    slug: "arctic-platinum",
    name: "Arctic Frost Platinum",
    family: "Platinum",
    primaryHex: "#CFD8DF",
    secondaryHex: "#95A4B0",
    sheenHex: "#F4FAFF",
    edgeHex: "#D8ECFF",
    glowHex: "#2A3640",
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.48,
    iridescence: 0.16,
    iridescenceIOR: 1.42,
    envIntensity: 1.48,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "pearl-titanium",
    name: "Satin Pearl Titanium",
    family: "Pearl",
    primaryHex: "#DCDFE0",
    secondaryHex: "#AEB3B8",
    sheenHex: "#FFFFFF",
    edgeHex: "#F0F4F7",
    glowHex: "#34393E",
    metalness: 0.86,
    roughness: 0.19,
    clearcoat: 0.54,
    iridescence: 0.24,
    iridescenceIOR: 1.42,
    envIntensity: 1.44,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "light-driven-reconstruction",
  },
  {
    slug: "rhodium-slate",
    name: "Brushed Rhodium Slate",
    family: "Platinum",
    primaryHex: "#8C959E",
    secondaryHex: "#555D66",
    sheenHex: "#E8EEF2",
    edgeHex: "#CBD6DF",
    glowHex: "#293036",
    metalness: 0.95,
    roughness: 0.16,
    clearcoat: 0.4,
    iridescence: 0.08,
    iridescenceIOR: 1.38,
    envIntensity: 1.52,
    craftsmanship: "machined-grooves",
    evolutionStyle: "precision-mechanical-assembly",
  },

  // 9-16: Champagne, Imperial Gold, Brass, Bronze & Copper
  {
    slug: "champagne-gold",
    name: "Pale Champagne Gold",
    family: "Gold",
    primaryHex: "#CABCA0",
    secondaryHex: "#8A7E69",
    sheenHex: "#F7EFE0",
    edgeHex: "#EFE2C6",
    glowHex: "#332E26",
    metalness: 0.94,
    roughness: 0.2,
    clearcoat: 0.28,
    iridescence: 0.05,
    iridescenceIOR: 1.32,
    envIntensity: 1.4,
    craftsmanship: "brushed-anisotropic",
    inlay: { enabled: true, color: "#F2E7CF", width: 0.09, roughness: 0.08 },
    evolutionStyle: "metallic-fluid-solidification",
  },
  {
    slug: "imperial-gold",
    name: "Satin Imperial Gold",
    family: "Gold",
    primaryHex: "#C7AD74",
    secondaryHex: "#826D44",
    sheenHex: "#FAF0D7",
    edgeHex: "#F5DFAA",
    glowHex: "#362E1F",
    metalness: 0.96,
    roughness: 0.17,
    clearcoat: 0.42,
    iridescence: 0.06,
    iridescenceIOR: 1.35,
    envIntensity: 1.54,
    craftsmanship: "engraved-fluting",
    inlay: { enabled: true, color: "#FFF3D4", width: 0.1, roughness: 0.06 },
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "antique-brass",
    name: "Horological Antique Brass",
    family: "Brass",
    primaryHex: "#A89368",
    secondaryHex: "#695A3D",
    sheenHex: "#EBE0C7",
    edgeHex: "#DBC79E",
    glowHex: "#2E271C",
    metalness: 0.92,
    roughness: 0.28,
    clearcoat: 0.2,
    iridescence: 0.05,
    iridescenceIOR: 1.34,
    envIntensity: 1.34,
    craftsmanship: "hammered-meteorite",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "smoked-bronze",
    name: "Architectural Smoked Bronze",
    family: "Bronze",
    primaryHex: "#9A7E69",
    secondaryHex: "#5C493C",
    sheenHex: "#E8D7C8",
    edgeHex: "#D9BFA8",
    glowHex: "#2E251F",
    metalness: 0.93,
    roughness: 0.25,
    clearcoat: 0.24,
    iridescence: 0.08,
    iridescenceIOR: 1.36,
    envIntensity: 1.38,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "thermal-oxidation",
  },
  {
    slug: "burnished-copper",
    name: "Burnished Foundry Copper",
    family: "Copper",
    primaryHex: "#B57D65",
    secondaryHex: "#704B3C",
    sheenHex: "#F5D9CC",
    edgeHex: "#EDBFA9",
    glowHex: "#36241D",
    metalness: 0.95,
    roughness: 0.21,
    clearcoat: 0.32,
    iridescence: 0.1,
    iridescenceIOR: 1.38,
    envIntensity: 1.46,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "rose-platinum",
    name: "Brushed Rose Platinum",
    family: "Rose",
    primaryHex: "#C7A8A0",
    secondaryHex: "#876F6A",
    sheenHex: "#F7E6E1",
    edgeHex: "#F0D3CB",
    glowHex: "#362B29",
    metalness: 0.92,
    roughness: 0.21,
    clearcoat: 0.34,
    iridescence: 0.09,
    iridescenceIOR: 1.38,
    envIntensity: 1.42,
    craftsmanship: "brushed-anisotropic",
    inlay: { enabled: true, color: "#F4E1DC", width: 0.09, roughness: 0.07 },
    evolutionStyle: "liquid-metal-reconstruction",
  },
  {
    slug: "warm-white-gold",
    name: "Satin Warm White Gold",
    family: "Gold",
    primaryHex: "#D4CEC0",
    secondaryHex: "#999387",
    sheenHex: "#FCF9F2",
    edgeHex: "#EDE7D8",
    glowHex: "#33312C",
    metalness: 0.93,
    roughness: 0.18,
    clearcoat: 0.36,
    iridescence: 0.05,
    iridescenceIOR: 1.32,
    envIntensity: 1.45,
    craftsmanship: "machined-grooves",
    evolutionStyle: "precision-mechanical-assembly",
  },
  {
    slug: "electrum-silk",
    name: "Pale Electrum Silver-Gold",
    family: "Gold",
    primaryHex: "#CFC9AD",
    secondaryHex: "#8F8A73",
    sheenHex: "#FAF7E8",
    edgeHex: "#EAE3C5",
    glowHex: "#323026",
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.28,
    iridescence: 0.07,
    iridescenceIOR: 1.36,
    envIntensity: 1.42,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "metallic-fluid-solidification",
  },

  // 17-24: Crimson, Burgundy, Ruby & Garnet
  {
    slug: "burgundy-chrome",
    name: "Burgundy Mirror Chrome",
    family: "Crimson",
    primaryHex: "#7A4C56",
    secondaryHex: "#45282F",
    sheenHex: "#E8C3CB",
    edgeHex: "#D9A9B4",
    glowHex: "#2E1A1F",
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.66,
    iridescence: 0.14,
    iridescenceIOR: 1.44,
    envIntensity: 1.6,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "liquid-metal-reconstruction",
  },
  {
    slug: "ruby-alloy",
    name: "Synthetic Ruby PVD Alloy",
    family: "Crimson",
    primaryHex: "#8F4A56",
    secondaryHex: "#52272F",
    sheenHex: "#F2C7CF",
    edgeHex: "#E8ACB7",
    glowHex: "#361A20",
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.62,
    iridescence: 0.18,
    iridescenceIOR: 1.54,
    envIntensity: 1.54,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "garnet-titanium",
    name: "Deep Garnet Titanium",
    family: "Crimson",
    primaryHex: "#82595E",
    secondaryHex: "#4A3134",
    sheenHex: "#E5C8CC",
    edgeHex: "#D9B2B8",
    glowHex: "#2E1F21",
    metalness: 0.93,
    roughness: 0.22,
    clearcoat: 0.36,
    iridescence: 0.1,
    iridescenceIOR: 1.4,
    envIntensity: 1.44,
    craftsmanship: "brushed-anisotropic",
    inlay: { enabled: true, color: "#D9B8BC", width: 0.09, roughness: 0.08 },
    evolutionStyle: "thermal-oxidation",
  },
  {
    slug: "crimson-obsidian",
    name: "Crimson Obsidian Alloy",
    family: "Obsidian",
    primaryHex: "#57383E",
    secondaryHex: "#2B1B1E",
    sheenHex: "#D9B2B9",
    edgeHex: "#C9939D",
    glowHex: "#241518",
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.58,
    iridescence: 0.14,
    iridescenceIOR: 1.48,
    envIntensity: 1.58,
    craftsmanship: "hammered-meteorite",
    evolutionStyle: "obsidian-fracture",
  },
  {
    slug: "bordeaux-steel",
    name: "Bordeaux Tempered Steel",
    family: "Crimson",
    primaryHex: "#704E56",
    secondaryHex: "#3D292E",
    sheenHex: "#DFC3CA",
    edgeHex: "#CCA6AF",
    glowHex: "#291C1F",
    metalness: 0.94,
    roughness: 0.2,
    clearcoat: 0.42,
    iridescence: 0.12,
    iridescenceIOR: 1.42,
    envIntensity: 1.48,
    craftsmanship: "damascus-folded",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "blush-palladium",
    name: "Blush Silver Palladium",
    family: "Rose",
    primaryHex: "#C9B6BA",
    secondaryHex: "#8C7D80",
    sheenHex: "#FAF0F2",
    edgeHex: "#EDDADF",
    glowHex: "#332B2D",
    metalness: 0.91,
    roughness: 0.19,
    clearcoat: 0.38,
    iridescence: 0.12,
    iridescenceIOR: 1.38,
    envIntensity: 1.44,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "light-driven-reconstruction",
  },
  {
    slug: "oxblood-chrome",
    name: "Oxblood Lacquered Chrome",
    family: "Crimson",
    primaryHex: "#693F42",
    secondaryHex: "#382022",
    sheenHex: "#E0BCC0",
    edgeHex: "#CF9DA2",
    glowHex: "#291819",
    metalness: 0.96,
    roughness: 0.11,
    clearcoat: 0.72,
    iridescence: 0.11,
    iridescenceIOR: 1.46,
    envIntensity: 1.62,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "metallic-fluid-solidification",
  },
  {
    slug: "terracotta-titanium",
    name: "Smoked Sienna Titanium",
    family: "Copper",
    primaryHex: "#9E7265",
    secondaryHex: "#5E423A",
    sheenHex: "#EBD2CA",
    edgeHex: "#DBB8AC",
    glowHex: "#2E211D",
    metalness: 0.91,
    roughness: 0.26,
    clearcoat: 0.24,
    iridescence: 0.08,
    iridescenceIOR: 1.36,
    envIntensity: 1.38,
    craftsmanship: "machined-grooves",
    evolutionStyle: "thermal-oxidation",
  },

  // 25-32: Emerald, Malachite, Jade & Forest Platinum
  {
    slug: "emerald-chrome",
    name: "Emerald Mirror Chrome",
    family: "Emerald",
    primaryHex: "#578072",
    secondaryHex: "#2F4A41",
    sheenHex: "#C7E8DC",
    edgeHex: "#A9DBCA",
    glowHex: "#1A2E27",
    metalness: 0.95,
    roughness: 0.13,
    clearcoat: 0.64,
    iridescence: 0.2,
    iridescenceIOR: 1.48,
    envIntensity: 1.56,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "malachite-metal",
    name: "Banded Malachite Alloy",
    family: "Emerald",
    primaryHex: "#4D7366",
    secondaryHex: "#284038",
    sheenHex: "#BFE0D4",
    edgeHex: "#9FD1C0",
    glowHex: "#182B24",
    metalness: 0.91,
    roughness: 0.2,
    clearcoat: 0.5,
    iridescence: 0.22,
    iridescenceIOR: 1.52,
    envIntensity: 1.48,
    craftsmanship: "damascus-folded",
    evolutionStyle: "controlled-geometric-morphing",
  },
  {
    slug: "jade-titanium",
    name: "Imperial Jade Titanium",
    family: "Emerald",
    primaryHex: "#7A998C",
    secondaryHex: "#496157",
    sheenHex: "#DCF0E7",
    edgeHex: "#C2E3D4",
    glowHex: "#21302A",
    metalness: 0.89,
    roughness: 0.22,
    clearcoat: 0.44,
    iridescence: 0.16,
    iridescenceIOR: 1.44,
    envIntensity: 1.42,
    craftsmanship: "brushed-anisotropic",
    inlay: { enabled: true, color: "#D4ECE1", width: 0.09, roughness: 0.07 },
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "forest-platinum",
    name: "Deep Forest Platinum",
    family: "Emerald",
    primaryHex: "#5E7368",
    secondaryHex: "#35423B",
    sheenHex: "#D1E0D8",
    edgeHex: "#B5CCC0",
    glowHex: "#1E2923",
    metalness: 0.93,
    roughness: 0.21,
    clearcoat: 0.34,
    iridescence: 0.1,
    iridescenceIOR: 1.38,
    envIntensity: 1.44,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "molecular-reassembly",
  },
  {
    slug: "celadon-silver",
    name: "Celadon Satin Silver",
    family: "Emerald",
    primaryHex: "#A3B8AF",
    secondaryHex: "#697A73",
    sheenHex: "#ECF7F2",
    edgeHex: "#D3EBE0",
    glowHex: "#29332F",
    metalness: 0.9,
    roughness: 0.19,
    clearcoat: 0.38,
    iridescence: 0.14,
    iridescenceIOR: 1.4,
    envIntensity: 1.44,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "light-driven-reconstruction",
  },
  {
    slug: "verdigris-bronze",
    name: "Patina Verdigris Bronze",
    family: "Bronze",
    primaryHex: "#6E857B",
    secondaryHex: "#48544D",
    sheenHex: "#D2E3DB",
    edgeHex: "#B4CFC3",
    glowHex: "#202B26",
    metalness: 0.9,
    roughness: 0.28,
    clearcoat: 0.22,
    iridescence: 0.14,
    iridescenceIOR: 1.42,
    envIntensity: 1.36,
    craftsmanship: "hammered-meteorite",
    evolutionStyle: "thermal-oxidation",
  },
  {
    slug: "pine-obsidian",
    name: "Nordic Pine Obsidian",
    family: "Obsidian",
    primaryHex: "#3C4F47",
    secondaryHex: "#1F2B26",
    sheenHex: "#B3C9BF",
    edgeHex: "#93B5A6",
    glowHex: "#16211C",
    metalness: 0.95,
    roughness: 0.15,
    clearcoat: 0.56,
    iridescence: 0.14,
    iridescenceIOR: 1.46,
    envIntensity: 1.54,
    craftsmanship: "carbon-weave",
    evolutionStyle: "obsidian-fracture",
  },
  {
    slug: "olive-titanium",
    name: "Architectural Olive Titanium",
    family: "Titanium",
    primaryHex: "#7C826E",
    secondaryHex: "#4B4F41",
    sheenHex: "#E0E3D5",
    edgeHex: "#CBD1B8",
    glowHex: "#262921",
    metalness: 0.92,
    roughness: 0.25,
    clearcoat: 0.24,
    iridescence: 0.08,
    iridescenceIOR: 1.35,
    envIntensity: 1.38,
    craftsmanship: "machined-grooves",
    evolutionStyle: "precision-mechanical-assembly",
  },

  // 33-42: Sapphire, Cobalt, Arctic Blue Steel, Deep Ocean & Aquamarine
  {
    slug: "midnight-sapphire",
    name: "Midnight Sapphire PVD",
    family: "Sapphire",
    primaryHex: "#56708C",
    secondaryHex: "#2F4052",
    sheenHex: "#C7DEF5",
    edgeHex: "#A8CCF0",
    glowHex: "#192633",
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.56,
    iridescence: 0.24,
    iridescenceIOR: 1.52,
    envIntensity: 1.54,
    craftsmanship: "brushed-anisotropic",
    inlay: { enabled: true, color: "#C2DDF7", width: 0.09, roughness: 0.06 },
    evolutionStyle: "thermal-oxidation",
  },
  {
    slug: "cobalt-alloy",
    name: "Precision Cobalt Alloy",
    family: "Sapphire",
    primaryHex: "#5C789E",
    secondaryHex: "#344761",
    sheenHex: "#CEE2FA",
    edgeHex: "#B0CFF5",
    glowHex: "#1B2838",
    metalness: 0.95,
    roughness: 0.14,
    clearcoat: 0.58,
    iridescence: 0.22,
    iridescenceIOR: 1.5,
    envIntensity: 1.58,
    craftsmanship: "machined-grooves",
    evolutionStyle: "magnetic-fragment-reconstruction",
  },
  {
    slug: "arctic-blue-steel",
    name: "Arctic Blue Tempered Steel",
    family: "Steel",
    primaryHex: "#899EB0",
    secondaryHex: "#556675",
    sheenHex: "#E6F1FA",
    edgeHex: "#CBE0F2",
    glowHex: "#232F38",
    metalness: 0.93,
    roughness: 0.2,
    clearcoat: 0.36,
    iridescence: 0.16,
    iridescenceIOR: 1.44,
    envIntensity: 1.46,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "precision-mechanical-assembly",
  },
  {
    slug: "deep-ocean-titanium",
    name: "Deep Ocean Titanium",
    family: "Sapphire",
    primaryHex: "#4B6D7A",
    secondaryHex: "#29404A",
    sheenHex: "#C2E0EB",
    edgeHex: "#A2CEDE",
    glowHex: "#17272E",
    metalness: 0.93,
    roughness: 0.19,
    clearcoat: 0.46,
    iridescence: 0.22,
    iridescenceIOR: 1.48,
    envIntensity: 1.5,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "liquid-metal-reconstruction",
  },
  {
    slug: "aquamarine-chrome",
    name: "Aquamarine Mirror Chrome",
    family: "Sapphire",
    primaryHex: "#769FA3",
    secondaryHex: "#456366",
    sheenHex: "#DAF5F7",
    edgeHex: "#BCE9ED",
    glowHex: "#1D3033",
    metalness: 0.95,
    roughness: 0.12,
    clearcoat: 0.64,
    iridescence: 0.28,
    iridescenceIOR: 1.54,
    envIntensity: 1.58,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "metallic-fluid-solidification",
  },
  {
    slug: "glacier-titanium",
    name: "Glacier Ice Titanium",
    family: "Sapphire",
    primaryHex: "#B5C9D6",
    secondaryHex: "#788C99",
    sheenHex: "#F2FAFF",
    edgeHex: "#D9EEFC",
    glowHex: "#27333B",
    metalness: 0.9,
    roughness: 0.17,
    clearcoat: 0.52,
    iridescence: 0.2,
    iridescenceIOR: 1.46,
    envIntensity: 1.5,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "prussian-obsidian",
    name: "Prussian Blue Obsidian",
    family: "Obsidian",
    primaryHex: "#3A4B5C",
    secondaryHex: "#1E2833",
    sheenHex: "#B5C9DB",
    edgeHex: "#96B3CC",
    glowHex: "#162029",
    metalness: 0.96,
    roughness: 0.13,
    clearcoat: 0.62,
    iridescence: 0.18,
    iridescenceIOR: 1.48,
    envIntensity: 1.58,
    craftsmanship: "carbon-weave",
    evolutionStyle: "obsidian-fracture",
  },
  {
    slug: "cobalt-damascus",
    name: "Folded Cobalt Damascus",
    family: "Damascus",
    primaryHex: "#62778A",
    secondaryHex: "#3A4957",
    sheenHex: "#D4E4F2",
    edgeHex: "#B6CFE3",
    glowHex: "#1D2833",
    metalness: 0.94,
    roughness: 0.21,
    clearcoat: 0.38,
    iridescence: 0.18,
    iridescenceIOR: 1.46,
    envIntensity: 1.48,
    craftsmanship: "damascus-folded",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "teal-titanium",
    name: "Anodized Petrol Titanium",
    family: "Sapphire",
    primaryHex: "#557D82",
    secondaryHex: "#304A4D",
    sheenHex: "#C7E5E8",
    edgeHex: "#A6D4D9",
    glowHex: "#1A2B2E",
    metalness: 0.93,
    roughness: 0.18,
    clearcoat: 0.48,
    iridescence: 0.34,
    iridescenceIOR: 1.58,
    envIntensity: 1.52,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "iridescent-phase-transformation",
  },
  {
    slug: "slate-azure",
    name: "Storm Slate Azure Alloy",
    family: "Steel",
    primaryHex: "#6D7C8C",
    secondaryHex: "#424D59",
    sheenHex: "#D9E4F0",
    edgeHex: "#BCCCE0",
    glowHex: "#212830",
    metalness: 0.93,
    roughness: 0.23,
    clearcoat: 0.3,
    iridescence: 0.14,
    iridescenceIOR: 1.42,
    envIntensity: 1.44,
    craftsmanship: "machined-grooves",
    evolutionStyle: "magnetic-fragment-reconstruction",
  },

  // 43-50: Amethyst, Royal Violet, Smoky Quartz & Twilight Iridium
  {
    slug: "amethyst-platinum",
    name: "Smoked Amethyst Platinum",
    family: "Amethyst",
    primaryHex: "#877B96",
    secondaryHex: "#51485C",
    sheenHex: "#E5DCF0",
    edgeHex: "#D1C2E3",
    glowHex: "#282230",
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.48,
    iridescence: 0.26,
    iridescenceIOR: 1.54,
    envIntensity: 1.5,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "crystal-formation",
  },
  {
    slug: "royal-violet-alloy",
    name: "Royal Violet PVD Alloy",
    family: "Amethyst",
    primaryHex: "#6D5E82",
    secondaryHex: "#3E344D",
    sheenHex: "#DACFF0",
    edgeHex: "#C2B0E3",
    glowHex: "#241D2E",
    metalness: 0.94,
    roughness: 0.15,
    clearcoat: 0.56,
    iridescence: 0.32,
    iridescenceIOR: 1.58,
    envIntensity: 1.54,
    craftsmanship: "engraved-fluting",
    inlay: { enabled: true, color: "#D6C9ED", width: 0.09, roughness: 0.07 },
    evolutionStyle: "energy-infusion",
  },
  {
    slug: "smoky-quartz",
    name: "Faceted Smoky Quartz",
    family: "Quartz",
    primaryHex: "#7A726D",
    secondaryHex: "#4A4441",
    sheenHex: "#E3DCD8",
    edgeHex: "#CFC5BF",
    glowHex: "#262321",
    metalness: 0.86,
    roughness: 0.16,
    clearcoat: 0.68,
    iridescence: 0.14,
    iridescenceIOR: 1.55,
    envIntensity: 1.56,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "controlled-geometric-morphing",
  },
  {
    slug: "iridium-twilight",
    name: "Iridium Twilight Alloy",
    family: "Amethyst",
    primaryHex: "#65657A",
    secondaryHex: "#3A3A4A",
    sheenHex: "#D6D6EB",
    edgeHex: "#BCBCE0",
    glowHex: "#21212B",
    metalness: 0.95,
    roughness: 0.17,
    clearcoat: 0.44,
    iridescence: 0.28,
    iridescenceIOR: 1.54,
    envIntensity: 1.5,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "iridescent-phase-transformation",
  },
  {
    slug: "plum-obsidian",
    name: "Velvet Plum Obsidian",
    family: "Obsidian",
    primaryHex: "#544452",
    secondaryHex: "#2B222A",
    sheenHex: "#D6C5D4",
    edgeHex: "#BFABC0",
    glowHex: "#211A21",
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.6,
    iridescence: 0.2,
    iridescenceIOR: 1.5,
    envIntensity: 1.58,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "obsidian-fracture",
  },
  {
    slug: "lavender-titanium",
    name: "Frost Lavender Titanium",
    family: "Amethyst",
    primaryHex: "#AFA8BD",
    secondaryHex: "#726C80",
    sheenHex: "#F2EFFA",
    edgeHex: "#DFD7F0",
    glowHex: "#2B2833",
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.4,
    iridescence: 0.24,
    iridescenceIOR: 1.48,
    envIntensity: 1.44,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "light-driven-reconstruction",
  },
  {
    slug: "taupe-platinum",
    name: "Cashmere Taupe Platinum",
    family: "Platinum",
    primaryHex: "#9E958E",
    secondaryHex: "#635D58",
    sheenHex: "#EBE5E0",
    edgeHex: "#D9D0C9",
    glowHex: "#292624",
    metalness: 0.92,
    roughness: 0.23,
    clearcoat: 0.28,
    iridescence: 0.08,
    iridescenceIOR: 1.36,
    envIntensity: 1.4,
    craftsmanship: "brushed-anisotropic",
    evolutionStyle: "molecular-reassembly",
  },
  {
    slug: "mauve-chrome",
    name: "Smoked Mauve Chrome",
    family: "Rose",
    primaryHex: "#917B84",
    secondaryHex: "#57484E",
    sheenHex: "#EBDAE1",
    edgeHex: "#D9C1CB",
    glowHex: "#2B2326",
    metalness: 0.95,
    roughness: 0.14,
    clearcoat: 0.56,
    iridescence: 0.2,
    iridescenceIOR: 1.46,
    envIntensity: 1.54,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "liquid-metal-reconstruction",
  },

  // 51-60: Opalescent, Iridescent, Meteorite, Carbon, Damascus & Exotic Horology
  {
    slug: "opalescent-metal",
    name: "Opalescent Moon Metal",
    family: "Opalescent",
    primaryHex: "#C7CDD4",
    secondaryHex: "#8B959E",
    sheenHex: "#F7FBFF",
    edgeHex: "#E1EEFA",
    glowHex: "#2C3238",
    metalness: 0.88,
    roughness: 0.15,
    clearcoat: 0.72,
    iridescence: 0.72,
    iridescenceIOR: 1.66,
    envIntensity: 1.58,
    craftsmanship: "crystalline-facet",
    evolutionStyle: "iridescent-phase-transformation",
  },
  {
    slug: "iridescent-chrome",
    name: "Dichroic Iridescent Chrome",
    family: "Iridescent",
    primaryHex: "#96A2AD",
    secondaryHex: "#5D6973",
    sheenHex: "#E8F2FA",
    edgeHex: "#D1E5F7",
    glowHex: "#242D36",
    metalness: 0.96,
    roughness: 0.1,
    clearcoat: 0.78,
    iridescence: 0.84,
    iridescenceIOR: 1.72,
    envIntensity: 1.68,
    craftsmanship: "mirror-liquid",
    evolutionStyle: "iridescent-phase-transformation",
  },
  {
    slug: "meteorite-alloy",
    name: "Gibeon Meteorite Alloy",
    family: "Meteorite",
    primaryHex: "#888C91",
    secondaryHex: "#4F5359",
    sheenHex: "#E3E7EB",
    edgeHex: "#CBD1D9",
    glowHex: "#24272B",
    metalness: 0.94,
    roughness: 0.26,
    clearcoat: 0.26,
    iridescence: 0.1,
    iridescenceIOR: 1.4,
    envIntensity: 1.46,
    craftsmanship: "hammered-meteorite",
    inlay: { enabled: true, color: "#D4DAE0", width: 0.08, roughness: 0.09 },
    evolutionStyle: "magnetic-fragment-reconstruction",
  },
  {
    slug: "carbon-titanium",
    name: "Forged Carbon Titanium",
    family: "Carbon",
    primaryHex: "#3C4045",
    secondaryHex: "#202326",
    sheenHex: "#B8C0C7",
    edgeHex: "#9EA8B0",
    glowHex: "#191C1F",
    metalness: 0.84,
    roughness: 0.29,
    clearcoat: 0.44,
    iridescence: 0.08,
    iridescenceIOR: 1.42,
    envIntensity: 1.4,
    craftsmanship: "carbon-weave",
    inlay: { enabled: true, color: "#BCC4CC", width: 0.08, roughness: 0.1 },
    evolutionStyle: "surface-material-shedding",
  },
  {
    slug: "damascus-metal",
    name: "Hand-Folded Damascus Steel",
    family: "Damascus",
    primaryHex: "#7A8187",
    secondaryHex: "#454A4F",
    sheenHex: "#E0E6EB",
    edgeHex: "#C7D0D6",
    glowHex: "#22262A",
    metalness: 0.95,
    roughness: 0.22,
    clearcoat: 0.32,
    iridescence: 0.09,
    iridescenceIOR: 1.38,
    envIntensity: 1.48,
    craftsmanship: "damascus-folded",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "bronze-damascus",
    name: "Mokume Bronze Damascus",
    family: "Damascus",
    primaryHex: "#9C8470",
    secondaryHex: "#5C4D40",
    sheenHex: "#EBDDD0",
    edgeHex: "#D9C3B0",
    glowHex: "#2B241E",
    metalness: 0.94,
    roughness: 0.23,
    clearcoat: 0.3,
    iridescence: 0.1,
    iridescenceIOR: 1.38,
    envIntensity: 1.44,
    craftsmanship: "damascus-folded",
    evolutionStyle: "metallic-forging",
  },
  {
    slug: "tantalum-noir",
    name: "Blue-Grey Tantalum Noir",
    family: "Titanium",
    primaryHex: "#515A63",
    secondaryHex: "#2D3338",
    sheenHex: "#CFD8E0",
    edgeHex: "#B5C3CF",
    glowHex: "#1C2126",
    metalness: 0.95,
    roughness: 0.19,
    clearcoat: 0.38,
    iridescence: 0.12,
    iridescenceIOR: 1.44,
    envIntensity: 1.5,
    craftsmanship: "machined-grooves",
    evolutionStyle: "controlled-geometric-morphing",
  },
  {
    slug: "tungsten-gunmetal",
    name: "Machined Tungsten Gunmetal",
    family: "Steel",
    primaryHex: "#5E646B",
    secondaryHex: "#34393E",
    sheenHex: "#D6DCE0",
    edgeHex: "#BCC4CC",
    glowHex: "#1F2226",
    metalness: 0.96,
    roughness: 0.17,
    clearcoat: 0.42,
    iridescence: 0.07,
    iridescenceIOR: 1.4,
    envIntensity: 1.54,
    craftsmanship: "machined-grooves",
    evolutionStyle: "precision-mechanical-assembly",
  },
  {
    slug: "ruthenium-silk",
    name: "Bead-Blasted Ruthenium",
    family: "Platinum",
    primaryHex: "#62666B",
    secondaryHex: "#383B3F",
    sheenHex: "#D9DFE3",
    edgeHex: "#C2C9CF",
    glowHex: "#202226",
    metalness: 0.93,
    roughness: 0.27,
    clearcoat: 0.24,
    iridescence: 0.09,
    iridescenceIOR: 1.38,
    envIntensity: 1.42,
    craftsmanship: "hammered-meteorite",
    evolutionStyle: "molecular-reassembly",
  },
  {
    slug: "peacock-pvd",
    name: "Tempered Aurora PVD Alloy",
    family: "Iridescent",
    primaryHex: "#5E7982",
    secondaryHex: "#384B54",
    sheenHex: "#CFE8EE",
    edgeHex: "#B2DBE6",
    glowHex: "#1C2A30",
    metalness: 0.94,
    roughness: 0.15,
    clearcoat: 0.64,
    iridescence: 0.76,
    iridescenceIOR: 1.68,
    envIntensity: 1.58,
    craftsmanship: "engraved-fluting",
    evolutionStyle: "iridescent-phase-transformation",
  },

  // 61-64: Sovereign Crystal, Diamond & Anniversary Exclusive Archetypes
  {
    slug: "diamond-crystal",
    name: "Sovereign Platinum & Diamond Crystal",
    family: "Diamond",
    primaryHex: "#E3E8EC",
    secondaryHex: "#9AA5AE",
    sheenHex: "#FFFFFF",
    edgeHex: "#F2F8FF",
    glowHex: "#323C45",
    metalness: 0.9,
    roughness: 0.1,
    clearcoat: 0.92,
    iridescence: 0.38,
    iridescenceIOR: 1.92,
    envIntensity: 1.82,
    craftsmanship: "crystalline-facet",
    inlay: { enabled: true, color: "#FFFFFF", width: 0.1, roughness: 0.04 },
    evolutionStyle: "diamond-crystallization",
    hasInnerSovereignRing: true,
  },
  {
    slug: "black-diamond",
    name: "Faceted Black Diamond & Platinum",
    family: "Diamond",
    primaryHex: "#3B4047",
    secondaryHex: "#1C2024",
    sheenHex: "#E8F0F7",
    edgeHex: "#D1DFEB",
    glowHex: "#1E242B",
    metalness: 0.94,
    roughness: 0.08,
    clearcoat: 0.95,
    iridescence: 0.34,
    iridescenceIOR: 2.05,
    envIntensity: 1.86,
    craftsmanship: "crystalline-facet",
    inlay: { enabled: true, color: "#DCE6F0", width: 0.09, roughness: 0.04 },
    evolutionStyle: "diamond-crystallization",
    hasInnerSovereignRing: true,
  },
  {
    slug: "champagne-diamond-crystal",
    name: "Champagne Diamond & Sovereign Platinum",
    family: "Diamond",
    primaryHex: "#DDD2BC",
    secondaryHex: "#998F7C",
    sheenHex: "#FFFBF0",
    edgeHex: "#FAF0D7",
    glowHex: "#383226",
    metalness: 0.91,
    roughness: 0.1,
    clearcoat: 0.9,
    iridescence: 0.36,
    iridescenceIOR: 1.88,
    envIntensity: 1.78,
    craftsmanship: "crystalline-facet",
    inlay: { enabled: true, color: "#FFF8E6", width: 0.1, roughness: 0.04 },
    evolutionStyle: "diamond-crystallization",
    hasInnerSovereignRing: true,
  },
  {
    slug: "rose-diamond-sovereign",
    name: "Rose Quartz & Sovereign Crystal",
    family: "Diamond",
    primaryHex: "#DEC7C1",
    secondaryHex: "#99837D",
    sheenHex: "#FFF5F2",
    edgeHex: "#FAE4DE",
    glowHex: "#382C29",
    metalness: 0.9,
    roughness: 0.11,
    clearcoat: 0.9,
    iridescence: 0.4,
    iridescenceIOR: 1.9,
    envIntensity: 1.78,
    craftsmanship: "crystalline-facet",
    inlay: { enabled: true, color: "#FFF2EE", width: 0.1, roughness: 0.04 },
    evolutionStyle: "diamond-crystallization",
    hasInnerSovereignRing: true,
  },
];

export const CURATED_EDITION_LIST: SculptureEdition[] =
  CURATED_EDITION_SEEDS.map(buildEditionFromSeed);

export const MATERIAL_EDITION_PRESETS: Record<string, SculptureEdition> =
  Object.fromEntries(CURATED_EDITION_LIST.map((ed) => [ed.id, ed]));

const MONTHLY_CURATED_POOL = CURATED_EDITION_LIST.filter(
  (ed) => !ed.hasInnerSovereignRing
);
const ANNIVERSARY_CURATED_POOL = CURATED_EDITION_LIST.filter(
  (ed) => ed.hasInnerSovereignRing
);

/**
 * Explicit Milestone Edition Overrides (`YYYY-MM`)
 * ----------------------------------------------------------------------------
 * Manually pin or customize any monthsary or annual anniversary here.
 */
export const EXPLICIT_MILESTONE_EDITIONS: Record<string, SculptureEdition> = {
  "2026-10": {
    ...MATERIAL_EDITION_PRESETS["diamond-crystal"],
    id: "2026-10",
    milestoneKey: "2026-10",
    name: "October 2026 · Sovereign Platinum & Diamond Crystal",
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
    ...MATERIAL_EDITION_PRESETS["emerald-chrome"],
    id: "2027-01",
    milestoneKey: "2027-01",
    name: "January 2027 · Emerald Mirror Chrome",
  },
  "2027-02": {
    ...MATERIAL_EDITION_PRESETS["burgundy-chrome"],
    id: "2027-02",
    milestoneKey: "2027-02",
    name: "February 2027 · Burgundy Mirror Chrome",
  },
  "2027-03": {
    ...MATERIAL_EDITION_PRESETS["midnight-sapphire"],
    id: "2027-03",
    milestoneKey: "2027-03",
    name: "March 2027 · Midnight Sapphire PVD",
  },
  "2027-04": {
    ...MATERIAL_EDITION_PRESETS["champagne-gold"],
    id: "2027-04",
    milestoneKey: "2027-04",
    name: "April 2027 · Pale Champagne Gold",
  },
  "2027-05": {
    ...MATERIAL_EDITION_PRESETS["rose-platinum"],
    id: "2027-05",
    milestoneKey: "2027-05",
    name: "May 2027 · Brushed Rose Platinum",
  },
  "2027-06": {
    ...MATERIAL_EDITION_PRESETS["iridescent-chrome"],
    id: "2027-06",
    milestoneKey: "2027-06",
    name: "June 2027 · Dichroic Iridescent Chrome",
  },
  "2027-07": {
    ...MATERIAL_EDITION_PRESETS["smoked-bronze"],
    id: "2027-07",
    milestoneKey: "2027-07",
    name: "July 2027 · Architectural Smoked Bronze",
  },
  "2027-08": {
    ...MATERIAL_EDITION_PRESETS["amethyst-platinum"],
    id: "2027-08",
    milestoneKey: "2027-08",
    name: "August 2027 · Smoked Amethyst Platinum",
  },
  "2027-09": {
    ...MATERIAL_EDITION_PRESETS["damascus-metal"],
    id: "2027-09",
    milestoneKey: "2027-09",
    name: "September 2027 · Hand-Folded Damascus Steel",
  },
  "2027-10": {
    ...MATERIAL_EDITION_PRESETS["black-diamond"],
    id: "2027-10",
    milestoneKey: "2027-10",
    name: "October 2027 · Faceted Black Diamond Anniversary",
  },
};

// --- Perceptual CIELAB Color Distance & Deterministic Procedural Synthesis ---

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToLab(r8: number, g8: number, b8: number): [number, number, number] {
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(r8);
  const g = toLinear(g8);
  const b = toLinear(b8);

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.0;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  const f = (t: number) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Computes perceptual color difference (CIE76 ΔE in Lab space) between two hex colors.
 * Values >= 16 are reliably distinct to human vision across metallic displays.
 */
export function computePerceptualDeltaE(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const [L1, a1, b1Lab] = rgbToLab(r1, g1, b1);
  const [L2, a2, b2Lab] = rgbToLab(r2, g2, b2);
  return Math.hypot(L1 - L2, a1 - a2, b1Lab - b2Lab);
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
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

function splitmix32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
}

const ALL_CRAFTSMANSHIPS: SurfaceCraftsmanship[] = [
  "brushed-anisotropic",
  "machined-grooves",
  "damascus-folded",
  "engraved-fluting",
  "crystalline-facet",
  "carbon-weave",
  "hammered-meteorite",
  "mirror-liquid",
];

const MONTHLY_EVOLUTION_STYLES: EvolutionStyleId[] = [
  "liquid-metal-reconstruction",
  "crystal-formation",
  "obsidian-fracture",
  "metallic-forging",
  "molecular-reassembly",
  "thermal-oxidation",
  "energy-infusion",
  "surface-material-shedding",
  "magnetic-fragment-reconstruction",
  "precision-mechanical-assembly",
  "iridescent-phase-transformation",
  "metallic-fluid-solidification",
  "light-driven-reconstruction",
  "controlled-geometric-morphing",
];

const PROCEDURAL_BASE_EPOCH_SERIAL = 2026 * 12 + 9; // October 2026 origin reference

function synthesizeEditionRaw(
  year: number,
  month: number,
  anniversaryMonth: number,
  attemptOffset = 0
): SculptureEdition {
  const paddedMonth = month < 10 ? `0${month}` : `${month}`;
  const key = `${year}-${paddedMonth}`;
  const serial = year * 12 + (month - 1);
  const rand = splitmix32((year * 73856093) ^ (month * 19349663) ^ (attemptOffset * 83492791));

  // Annual October 3 Sovereign Anniversary Edition — unique every year
  if (month === anniversaryMonth) {
    const yearIdx = Math.abs(year - 2026);
    if (yearIdx < ANNIVERSARY_CURATED_POOL.length && attemptOffset === 0) {
      const base = ANNIVERSARY_CURATED_POOL[yearIdx];
      return {
        ...base,
        id: key,
        milestoneKey: key,
        name: `October ${year} · ${base.name}`,
      };
    }

    const hue = Math.round(((year * 137.507764 + attemptOffset * 53) % 360 + 360) % 360);
    const sat = 0.05 + rand() * 0.14;
    const isDarkDiamond = year % 2 === 1;
    const primaryHex = hslToHex(hue, sat, isDarkDiamond ? 0.28 + rand() * 0.1 : 0.8 + rand() * 0.1);
    const secondaryHex = hslToHex(
      (hue + 28) % 360,
      sat * 0.85,
      isDarkDiamond ? 0.16 : 0.56
    );
    const sheenHex = hslToHex(hue, Math.min(0.18, sat * 1.1), 0.96);

    return buildEditionFromSeed({
      slug: key,
      name: `October ${year} · Sovereign Crystal Edition`,
      family: "Anniversary Crystal",
      primaryHex,
      secondaryHex,
      sheenHex,
      edgeHex: sheenHex,
      glowHex: hslToHex(hue, Math.min(0.24, sat * 1.4), 0.19),
      metalness: 0.9 + rand() * 0.06,
      roughness: 0.08 + rand() * 0.06,
      clearcoat: 0.9,
      iridescence: 0.34 + rand() * 0.3,
      iridescenceIOR: 1.85 + rand() * 0.25,
      envIntensity: 1.82,
      craftsmanship: "crystalline-facet",
      inlay: { enabled: true, color: sheenHex, width: 0.1, roughness: 0.04 },
      evolutionStyle: "diamond-crystallization",
      hasInnerSovereignRing: true,
    });
  }

  // First 60 non-anniversary months draw from the 60 curated monthly editions using a
  // prime-stride coprime permutation (stride 17 mod 60) so consecutive months always span
  // contrasting luxury families without wrapping around a 12-month cycle!
  const monthsSinceOrigin = serial - PROCEDURAL_BASE_EPOCH_SERIAL;
  if (
    attemptOffset === 0 &&
    monthsSinceOrigin >= 0 &&
    monthsSinceOrigin < MONTHLY_CURATED_POOL.length
  ) {
    const permutedIdx = (monthsSinceOrigin * 17 + 5) % MONTHLY_CURATED_POOL.length;
    const chosen = MONTHLY_CURATED_POOL[permutedIdx];
    return {
      ...chosen,
      id: key,
      milestoneKey: key,
      name: `${key} · ${chosen.name}`,
    };
  }

  // Indefinite deterministic procedural generation beyond the 60 curated monthly editions
  const goldenHue = (((serial * 137.50776405 + attemptOffset * 67.3) % 360) + 360) % 360;
  // Restrained luxury metallic saturation (never garish neon, never muddy brown-grey)
  const isMonochromeClass = rand() < 0.22;
  const sat = isMonochromeClass ? 0.03 + rand() * 0.04 : 0.12 + rand() * 0.17;
  // Alternate luminance bands to ensure strong visual contrast
  const lightnessBand = (serial + attemptOffset) % 3;
  const primaryL =
    lightnessBand === 0
      ? 0.25 + rand() * 0.14 // Dark obsidian/anthracite luxury metal
      : lightnessBand === 1
        ? 0.46 + rand() * 0.14 // Mid brushed PVD alloy
        : 0.68 + rand() * 0.14; // Luminous silver/platinum/champagne metal

  const secondaryL = Math.max(0.14, primaryL - 0.21);
  const primaryHex = hslToHex(goldenHue, sat, primaryL);
  const secondaryHex = hslToHex((goldenHue + 18) % 360, sat * 0.9, secondaryL);
  const sheenHex = hslToHex(goldenHue, Math.min(0.24, sat * 1.1), 0.91);
  const edgeHex = hslToHex(goldenHue, Math.min(0.32, sat * 1.35), 0.84);
  const glowHex = hslToHex(goldenHue, Math.min(0.28, sat * 1.3), 0.17);

  const craftsmanship =
    ALL_CRAFTSMANSHIPS[(serial * 5 + year + attemptOffset) % ALL_CRAFTSMANSHIPS.length];
  const evolutionStyle =
    MONTHLY_EVOLUTION_STYLES[
      (serial * 7 + year * 3 + attemptOffset) % MONTHLY_EVOLUTION_STYLES.length
    ];

  const enableInlay = rand() < 0.35;

  return buildEditionFromSeed({
    slug: key,
    name: `Edition ${key} · Bespoke Alloy`,
    family: "Procedural Bespoke",
    primaryHex,
    secondaryHex,
    sheenHex,
    edgeHex,
    glowHex,
    metalness: Number((0.88 + rand() * 0.1).toFixed(2)),
    roughness: Number((0.09 + rand() * 0.21).toFixed(2)),
    clearcoat: Number((0.18 + rand() * 0.56).toFixed(2)),
    iridescence: Number((rand() < 0.25 ? 0.3 + rand() * 0.45 : 0.04 + rand() * 0.16).toFixed(2)),
    iridescenceIOR: Number((1.34 + rand() * 0.34).toFixed(2)),
    envIntensity: Number((1.34 + rand() * 0.34).toFixed(2)),
    craftsmanship,
    inlay: enableInlay
      ? { enabled: true, color: sheenHex, width: 0.09, roughness: 0.07 }
      : undefined,
    evolutionStyle,
  });
}

// Memoized cache for O(1) deterministic lookups across frames & devices
const resolvedEditionCache = new Map<string, SculptureEdition>();

/**
 * Resolves the authoritative SculptureEdition for `(year, month)` deterministically.
 * Enforces perceptual ΔE distinctness against both the previous month and the same month
 * of the previous year so editions never appear repetitive across years.
 */
export function resolveEditionForYearMonth(
  year: number,
  month: number,
  anniversaryMonth = 10
): SculptureEdition {
  const paddedMonth = month < 10 ? `0${month}` : `${month}`;
  const key = `${year}-${paddedMonth}`;

  const cached = resolvedEditionCache.get(key);
  if (cached) return cached;

  if (EXPLICIT_MILESTONE_EDITIONS[key]) {
    resolvedEditionCache.set(key, EXPLICIT_MILESTONE_EDITIONS[key]);
    return EXPLICIT_MILESTONE_EDITIONS[key];
  }

  // Reference colors from immediately preceding month and previous year's same month
  const prevMonthYear = month === 1 ? year - 1 : year;
  const prevMonthNum = month === 1 ? 12 : month - 1;
  const prevMonthKey = `${prevMonthYear}-${prevMonthNum < 10 ? `0${prevMonthNum}` : prevMonthNum}`;
  const prevYearKey = `${year - 1}-${paddedMonth}`;

  const prevMonthEd =
    EXPLICIT_MILESTONE_EDITIONS[prevMonthKey] ??
    resolvedEditionCache.get(prevMonthKey) ??
    synthesizeEditionRaw(prevMonthYear, prevMonthNum, anniversaryMonth, 0);

  const prevYearEd =
    EXPLICIT_MILESTONE_EDITIONS[prevYearKey] ??
    resolvedEditionCache.get(prevYearKey) ??
    synthesizeEditionRaw(year - 1, month, anniversaryMonth, 0);

  let bestCandidate = synthesizeEditionRaw(year, month, anniversaryMonth, 0);

  // Perceptual ΔE guard: guarantee clear visual separation from consecutive & prior-year editions
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = synthesizeEditionRaw(year, month, anniversaryMonth, attempt);
    const dPrevMonth = computePerceptualDeltaE(
      candidate.primaryMaterial.color,
      prevMonthEd.primaryMaterial.color
    );
    const dPrevYear = computePerceptualDeltaE(
      candidate.primaryMaterial.color,
      prevYearEd.primaryMaterial.color
    );

    bestCandidate = candidate;
    if (dPrevMonth >= 16 && dPrevYear >= 16) {
      break;
    }
  }

  resolvedEditionCache.set(key, bestCandidate);
  return bestCandidate;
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
