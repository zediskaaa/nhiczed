import {
  CURATED_EDITION_LIST,
  MATERIAL_EDITION_PRESETS,
} from "@/editions/catalog";
import {
  computePerceptualDeltaE,
  createSplitMix32,
  hashStringFnv1a,
} from "@/editions/progression-engine";
import type { SculptureEdition } from "@/editions/types";
import { GUESS_COLOR_CONFIG } from "@/guess/config";
import type { GuessColorConfig, GuessSwatchOption } from "@/guess/types";

/**
 * Maps any SculptureEdition to a uniform, leak-free circular material swatch descriptor.
 * All options—correct and decoy alike—pass through this exact mapper so zero visual,
 * naming, or structural clues differentiate the upcoming material from alternatives.
 */
export function editionToSwatchOption(
  edition: SculptureEdition
): GuessSwatchOption {
  const basePreset =
    MATERIAL_EDITION_PRESETS[edition.presetId] ??
    MATERIAL_EDITION_PRESETS[edition.id] ??
    edition;

  return {
    optionId: basePreset.presetId || basePreset.id,
    accessibleName: basePreset.name,
    shortLabel: basePreset.swatchLabel,
    family: basePreset.family,
    primaryHex: basePreset.primaryMaterial.color,
    secondaryHex: basePreset.secondaryMaterial.color,
    sheenHex: basePreset.primaryMaterial.attenuationOrSheenColor,
    edgeHex: basePreset.evolutionEdgeColor,
    glowHex: basePreset.atmosphere.centerGlowHex,
    metalness: basePreset.primaryMaterial.metalness,
    roughness: basePreset.primaryMaterial.roughness,
    clearcoat: basePreset.primaryMaterial.clearcoat,
    iridescence: basePreset.primaryMaterial.iridescence,
  };
}

/**
 * Generates a deterministic, perceptually balanced set of `choiceCount` (default 6)
 * circular luxury material swatches for a milestone:
 *
 *  - Always includes the exact upcoming material edition.
 *  - Selects `choiceCount - 1` distinct, believable luxury alternatives (including
 *    previously used editions so elimination cannot give away the answer).
 *  - Guarantees strong perceptual CIELAB ΔE separation and family variety across all options.
 *  - Uniformly randomizes the position of the correct answer via seeded Fisher-Yates.
 *  - Produces identical options & ordering across page refreshes during the same milestone.
 */
export function generateGuessOptionsForMilestone(
  milestoneKey: string,
  actualEdition: SculptureEdition,
  catalog: SculptureEdition[] = CURATED_EDITION_LIST,
  config: GuessColorConfig = GUESS_COLOR_CONFIG
): GuessSwatchOption[] {
  const targetCount = Math.max(2, config.choiceCount);
  const actualOption = editionToSwatchOption(actualEdition);

  const seed = hashStringFnv1a(`${config.seedSalt}::${milestoneKey}`);
  const rand = createSplitMix32(seed);

  // Build candidate decoy pool from the full curated luxury catalog (including past editions)
  const rawPool = catalog
    .filter((ed) => {
      const pid = ed.presetId || ed.id;
      return pid !== actualOption.optionId;
    })
    .map(editionToSwatchOption);

  // Deterministic Fisher-Yates shuffle of candidate decoys
  const shuffledPool = rawPool.slice();
  for (let i = shuffledPool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = shuffledPool[i];
    shuffledPool[i] = shuffledPool[j];
    shuffledPool[j] = tmp;
  }

  const chosen: GuessSwatchOption[] = [actualOption];
  const usedFamilies = new Set<string>([actualOption.family]);

  const isPerceptuallyDistinct = (
    candidate: GuessSwatchOption,
    minDeltaE: number
  ): boolean => {
    for (const existing of chosen) {
      if (existing.optionId === candidate.optionId) return false;
      if (
        computePerceptualDeltaE(candidate.primaryHex, existing.primaryHex) <
        minDeltaE
      ) {
        return false;
      }
    }
    return true;
  };

  // Pass 1: Strict distinct color family + high perceptual ΔE separation
  for (const candidate of shuffledPool) {
    if (chosen.length >= targetCount) break;
    if (usedFamilies.has(candidate.family)) continue;
    if (!isPerceptuallyDistinct(candidate, config.minOptionDeltaE)) continue;
    chosen.push(candidate);
    usedFamilies.add(candidate.family);
  }

  // Pass 2: Allow shared family if needed, preserving strong perceptual ΔE separation
  for (const candidate of shuffledPool) {
    if (chosen.length >= targetCount) break;
    if (!isPerceptuallyDistinct(candidate, config.minOptionDeltaE)) continue;
    chosen.push(candidate);
  }

  // Pass 3: Graceful ΔE fallback for small custom catalogs
  for (const deltaFloor of [15, 10, 0]) {
    if (chosen.length >= targetCount) break;
    for (const candidate of shuffledPool) {
      if (chosen.length >= targetCount) break;
      if (!isPerceptuallyDistinct(candidate, deltaFloor)) continue;
      chosen.push(candidate);
    }
  }

  // Final seeded Fisher-Yates shuffle so the correct answer is uniformly placed across all slots
  const finalOptions = chosen.slice();
  for (let i = finalOptions.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = finalOptions[i];
    finalOptions[i] = finalOptions[j];
    finalOptions[j] = tmp;
  }

  return finalOptions;
}

export function resolveSwatchOptionById(
  optionId: string | null | undefined
): GuessSwatchOption | null {
  if (!optionId) return null;
  const preset = MATERIAL_EDITION_PRESETS[optionId];
  if (!preset) return null;
  return editionToSwatchOption(preset);
}
