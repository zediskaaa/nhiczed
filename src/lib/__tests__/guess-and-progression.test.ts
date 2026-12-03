import { describe, expect, it } from "vitest";
import {
  ANNIVERSARY_CURATED_POOL,
  CURATED_EDITION_LIST,
  MATERIAL_EDITION_PRESETS,
  MONTHLY_CURATED_POOL,
  computePerceptualDeltaE,
  createCustomProgressionEngine,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import { yearMonthToSerial } from "@/editions/progression-engine";
import type { SculptureEdition } from "@/editions/types";
import { GUESS_COLOR_CONFIG } from "@/guess/config";
import { generateGuessOptionsForMilestone } from "@/guess/options-generator";

describe("100-Year Non-Predictable Overlapping Material Progression & Guess System", () => {
  it("expands the curated luxury collection to 82 distinct editions spanning all required luxury families", () => {
    expect(CURATED_EDITION_LIST.length).toBeGreaterThanOrEqual(82);
    expect(MONTHLY_CURATED_POOL.length).toBeGreaterThanOrEqual(72);
    expect(ANNIVERSARY_CURATED_POOL.length).toBeGreaterThanOrEqual(10);

    const families = new Set(CURATED_EDITION_LIST.map((e) => e.family));
    for (const expectedFamily of [
      "Titanium",
      "Silver",
      "Platinum",
      "Obsidian",
      "Emerald",
      "Sapphire",
      "Crimson",
      "Amethyst",
      "Rose",
      "Gold",
      "Bronze",
      "Copper",
      "Pearl",
      "Quartz",
      "Iridescent",
      "Diamond",
    ]) {
      expect(families.has(expectedFamily)).toBe(true);
    }
  });

  it("simulates 100 years (1,200 months) verifying early recycling, zero predictable 1-choice lock, cooldowns, ΔE distinctness, and healthy distribution", () => {
    const engine = createCustomProgressionEngine(CURATED_EDITION_LIST);
    const timeline = engine.simulateMonths(1200);
    expect(timeline.length).toBe(1200);

    const monthlySteps = timeline.filter((s) => !s.isAnniversary);
    const anniversarySteps = timeline.filter((s) => s.isAnniversary);

    expect(monthlySteps.length).toBe(1100);
    expect(anniversarySteps.length).toBe(100);

    // 1. Pool NEVER narrows down to 1 predictable option (always >= 8 monthly, >= 4 anniversary)
    const minMonthlyEligible = Math.min(
      ...monthlySteps.map((s) => s.eligibleCandidateCount)
    );
    const minAnnivEligible = Math.min(
      ...anniversarySteps.map((s) => s.eligibleCandidateCount)
    );
    expect(minMonthlyEligible).toBeGreaterThanOrEqual(8);
    expect(minAnnivEligible).toBeGreaterThanOrEqual(4);

    // 2. Early overlapping recycling triggers repeatedly over 100 years without pool exhaustion
    const monthlyRecycleEvents = monthlySteps.filter((s) => s.didEarlyRecycle);
    const annivRecycleEvents = anniversarySteps.filter((s) => s.didEarlyRecycle);
    expect(monthlyRecycleEvents.length).toBeGreaterThanOrEqual(12);
    expect(annivRecycleEvents.length).toBeGreaterThanOrEqual(12);

    // 3. Cooldown enforcement: no monthly repeat within 18 months; no anniversary repeat within 3 years (36 months)
    for (const step of monthlySteps) {
      if (step.monthsSinceLastUsed !== null) {
        expect(step.monthsSinceLastUsed).toBeGreaterThanOrEqual(18);
      }
    }
    for (const step of anniversarySteps) {
      if (step.monthsSinceLastUsed !== null) {
        expect(step.monthsSinceLastUsed).toBeGreaterThanOrEqual(36);
      }
    }

    // 4. Consecutive months NEVER repeat identical material & preserve strong perceptual ΔE
    for (let i = 1; i < timeline.length; i++) {
      const prev = timeline[i - 1];
      const curr = timeline[i];
      expect(curr.edition.presetId).not.toBe(prev.edition.presetId);
      expect(curr.deltaEFromPrevMonth).not.toBeNull();
      expect(curr.deltaEFromPrevMonth!).toBeGreaterThanOrEqual(18);
    }

    // 5. Healthy balanced distribution across ALL 72 monthly and ALL 8 anniversary curated editions
    const monthlyCounts = new Map<string, number>();
    for (const ed of MONTHLY_CURATED_POOL) monthlyCounts.set(ed.presetId, 0);
    for (const step of monthlySteps) {
      monthlyCounts.set(
        step.edition.presetId,
        (monthlyCounts.get(step.edition.presetId) ?? 0) + 1
      );
    }

    const monthlyCountValues = Array.from(monthlyCounts.values());
    // Mean is 1100 / 72 ≈ 15.3 appearances per material across 100 years
    expect(Math.min(...monthlyCountValues)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...monthlyCountValues)).toBeLessThanOrEqual(24);

    const annivCounts = new Map<string, number>();
    for (const ed of ANNIVERSARY_CURATED_POOL) annivCounts.set(ed.presetId, 0);
    for (const step of anniversarySteps) {
      annivCounts.set(
        step.edition.presetId,
        (annivCounts.get(step.edition.presetId) ?? 0) + 1
      );
    }
    const annivCountValues = Array.from(annivCounts.values());
    // Mean is 100 / 10 = 10 appearances across 100 years
    expect(Math.min(...annivCountValues)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...annivCountValues)).toBeLessThanOrEqual(16);
  });

  it("produces bit-for-bit identical editions across independent sessions and refreshes", () => {
    const engineA = createCustomProgressionEngine(CURATED_EDITION_LIST);
    const engineB = createCustomProgressionEngine(CURATED_EDITION_LIST);

    const runA = engineA.simulateMonths(240);
    const runB = engineB.simulateMonths(240);

    for (let i = 0; i < 240; i++) {
      expect(runA[i].edition.presetId).toBe(runB[i].edition.presetId);
      expect(runA[i].edition.primaryMaterial.color).toBe(
        runB[i].edition.primaryMaterial.color
      );
    }
  });

  it("admits newly added future materials into future cycles without mutating any historical edition", () => {
    const introSerial = yearMonthToSerial(2028, 1);
    const baselineEngine = createCustomProgressionEngine(CURATED_EDITION_LIST);
    const baselineTimeline = baselineEngine.simulateMonths(180);

    const baseTemplate = MATERIAL_EDITION_PRESETS["emerald-chrome"];
    const futureAdditions: SculptureEdition[] = [
      {
        ...baseTemplate,
        id: "future-cobalt-gold",
        presetId: "future-cobalt-gold",
        name: "Future Cobalt & White Gold",
        swatchLabel: "Cobalt Gold",
        family: "Sapphire",
        availableFromSerial: introSerial,
        primaryMaterial: {
          ...baseTemplate.primaryMaterial,
          color: "#43608A",
        },
      },
      {
        ...baseTemplate,
        id: "future-scarlet-bronze",
        presetId: "future-scarlet-bronze",
        name: "Future Scarlet Bronze",
        swatchLabel: "Scarlet Bronze",
        family: "Crimson",
        availableFromSerial: introSerial,
        primaryMaterial: {
          ...baseTemplate.primaryMaterial,
          color: "#96403E",
        },
      },
      {
        ...baseTemplate,
        id: "future-opal-titanium",
        presetId: "future-opal-titanium",
        name: "Future Opal Titanium",
        swatchLabel: "Opal Titanium",
        family: "Opalescent",
        availableFromSerial: introSerial,
        primaryMaterial: {
          ...baseTemplate.primaryMaterial,
          color: "#C4D1D6",
        },
      },
    ];

    const expandedEngine = createCustomProgressionEngine([
      ...CURATED_EDITION_LIST,
      ...futureAdditions,
    ]);
    const expandedTimeline = expandedEngine.simulateMonths(180);

    // Every single historical month BEFORE Jan 2028 remains 100% unchanged!
    const historicalSteps = baselineTimeline.filter((s) => s.serial < introSerial);
    expect(historicalSteps.length).toBe(27); // Oct 2025 -> Dec 2027
    for (let i = 0; i < historicalSteps.length; i++) {
      expect(expandedTimeline[i].edition.presetId).toBe(
        baselineTimeline[i].edition.presetId
      );
    }

    // All 3 newly introduced materials organically enter and appear in future milestones
    const futurePresetIds = new Set(
      expandedTimeline
        .filter((s) => s.serial >= introSerial)
        .map((s) => s.edition.presetId)
    );
    expect(futurePresetIds.has("future-cobalt-gold")).toBe(true);
    expect(futurePresetIds.has("future-scarlet-bronze")).toBe(true);
    expect(futurePresetIds.has("future-opal-titanium")).toBe(true);
  });

  it("generates 6 distinct, balanced, uniformly positioned Guess the Color swatches consistent across refreshes", () => {
    const positionCounts = [0, 0, 0, 0, 0, 0];
    const pastPresetIds = new Set<string>();
    let decoyHitPreviouslyUsedCount = 0;

    for (let offset = 0; offset < 60; offset++) {
      const serial = yearMonthToSerial(2026, 1) + offset;
      const year = Math.floor(serial / 12);
      const month = (serial % 12) + 1;
      const key = `${year}-${month < 10 ? `0${month}` : month}`;
      const actual = resolveEditionForYearMonth(year, month);

      const options = generateGuessOptionsForMilestone(
        key,
        actual,
        CURATED_EDITION_LIST,
        GUESS_COLOR_CONFIG
      );
      // Refresh consistency: identical array & order on repeated call
      const optionsAgain = generateGuessOptionsForMilestone(
        key,
        actual,
        CURATED_EDITION_LIST,
        GUESS_COLOR_CONFIG
      );
      expect(options.map((o) => o.optionId)).toEqual(
        optionsAgain.map((o) => o.optionId)
      );

      expect(options.length).toBe(6);

      // Unique option IDs & exact upcoming material included once
      const uniqueIds = new Set(options.map((o) => o.optionId));
      expect(uniqueIds.size).toBe(6);
      const answerIdx = options.findIndex(
        (o) => o.optionId === actual.presetId
      );
      expect(answerIdx).toBeGreaterThanOrEqual(0);
      expect(answerIdx).toBeLessThan(6);
      positionCounts[answerIdx] += 1;

      // Pairwise perceptual ΔE distinctness across all 6 options
      for (let a = 0; a < options.length; a++) {
        for (let b = a + 1; b < options.length; b++) {
          const deltaE = computePerceptualDeltaE(
            options[a].primaryHex,
            options[b].primaryHex
          );
          expect(deltaE).toBeGreaterThanOrEqual(18);
        }
      }

      // Check whether decoys naturally include previously used editions (prevents elimination)
      for (const opt of options) {
        if (opt.optionId !== actual.presetId && pastPresetIds.has(opt.optionId)) {
          decoyHitPreviouslyUsedCount += 1;
        }
      }
      pastPresetIds.add(actual.presetId);
    }

    // Correct answer spreads across ALL 6 positions over 60 milestones (no positional clue!)
    for (const slotHits of positionCounts) {
      expect(slotHits).toBeGreaterThanOrEqual(3);
    }
    // Previously used editions appear cleanly among believable decoys
    expect(decoyHitPreviouslyUsedCount).toBeGreaterThanOrEqual(20);
  });
});
