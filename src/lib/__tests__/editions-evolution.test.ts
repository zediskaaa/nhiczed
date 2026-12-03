import { describe, expect, it } from "vitest";
import {
  CURATED_EDITION_LIST,
  computePerceptualDeltaE,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import {
  EVOLUTION_STYLE_MODULES,
  evaluateRewindFrame,
} from "@/editions/evolution-choreography";
import {
  evaluateTimepieceState,
  zonedWallClockToEpochMs,
} from "@/lib/timepiece-engine";

describe("Extensible 64-Edition Catalog & 6-Phase Evolution System", () => {
  it("provides at least 60 curated luxury material editions across distinct families", () => {
    expect(CURATED_EDITION_LIST.length).toBeGreaterThanOrEqual(64);
    const families = new Set(CURATED_EDITION_LIST.map((e) => e.family));
    expect(families.size).toBeGreaterThanOrEqual(12);
  });

  it("switches activeEdition at midnight on the 3rd and retains the evolved edition all month", () => {
    const dec2Late = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 2, hour: 23, minute: 59, second: 59 },
      "Asia/Manila"
    );
    const dec3Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const dec4AfterCelebration = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 4, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const jan3Midnight = zonedWallClockToEpochMs(
      { year: 2027, month: 1, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );

    expect(evaluateTimepieceState(dec2Late).activeEdition.key).toBe("2026-11");

    const onDec3 = evaluateTimepieceState(dec3Midnight);
    expect(onDec3.mode).toBe("celebration");
    expect(onDec3.activeEdition.key).toBe("2026-12");
    expect(onDec3.previousEdition.key).toBe("2026-11");

    const onDec4 = evaluateTimepieceState(dec4AfterCelebration);
    expect(onDec4.mode).toBe("normal");
    expect(onDec4.activeEdition.key).toBe("2026-12");

    const onJan3 = evaluateTimepieceState(jan3Midnight);
    expect(onJan3.mode).toBe("celebration");
    expect(onJan3.activeEdition.key).toBe("2027-01");
    expect(onJan3.previousEdition.key).toBe("2026-12");
  });

  it("assigns Sovereign Crystal Anniversary editions on October 3 and remains distinct across years", () => {
    const oct2026 = resolveEditionForYearMonth(2026, 10);
    const oct2027 = resolveEditionForYearMonth(2027, 10);
    const oct2035 = resolveEditionForYearMonth(2035, 10);

    expect(oct2026.hasInnerSovereignRing).toBe(true);
    expect(oct2026.evolutionStyle).toBe("diamond-crystallization");
    expect(oct2027.hasInnerSovereignRing).toBe(true);
    expect(oct2035.hasInnerSovereignRing).toBe(true);
    expect(oct2026.primaryMaterial.color).not.toBe(oct2027.primaryMaterial.color);
  });

  it("generates deterministic, perceptually distinct editions well beyond the 64 curated presets without wrapping", () => {
    const m1 = resolveEditionForYearMonth(2034, 4);
    const m2 = resolveEditionForYearMonth(2034, 5);
    const mNextYear = resolveEditionForYearMonth(2035, 4);

    // Deterministic across calls
    expect(resolveEditionForYearMonth(2034, 4).primaryMaterial.color).toBe(
      m1.primaryMaterial.color
    );

    // Perceptual color distance guarantees consecutive & year-over-year distinctness
    expect(
      computePerceptualDeltaE(m1.primaryMaterial.color, m2.primaryMaterial.color)
    ).toBeGreaterThanOrEqual(16);
    expect(
      computePerceptualDeltaE(
        m1.primaryMaterial.color,
        mNextYear.primaryMaterial.color
      )
    ).toBeGreaterThanOrEqual(16);
  });

  it("progresses cleanly through pre-evolution shake, impact, continuous wave, zero-snap settlement, and reverse rewind across all 15 styles", () => {
    const modules = Object.values(EVOLUTION_STYLE_MODULES);
    expect(modules.length).toBe(15);

    for (const mod of modules) {
      const p1 = mod.evaluateFrame(0.1);
      const p2 = mod.evaluateFrame(0.36);
      const p3 = mod.evaluateFrame(0.44);
      const p4 = mod.evaluateFrame(0.66);
      const p5 = mod.evaluateFrame(0.92);
      const done = mod.evaluateFrame(1.0);

      expect(p1.phase).toBe("awakening");
      // Pre-evolution progressive camera shake builds BEFORE material wave
      expect(p2.phase).toBe("energy-accumulation");
      expect(p2.cameraShakeIntensity).toBeGreaterThan(0.05);
      expect(p2.shaderWaveProgress).toBe(0);

      // Controlled transformation impact peaks and ignites continuous wave
      expect(p3.phase).toBe("transformation-impact");
      expect(p3.impactPulse).toBeGreaterThan(0);
      expect(p3.shockwaveProgress).toBeGreaterThanOrEqual(0);

      // Continuous surface propagation
      expect(p4.phase).toBe("continuous-evolution");
      expect(p4.shaderWaveProgress).toBeGreaterThan(0.2);
      expect(p4.shaderWaveProgress).toBeLessThan(0.95);

      // Final settlement & smooth zero-snap return to resting poise
      expect(p5.phase).toBe("final-settlement");
      expect(done.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(done.ringSeparationZ).toBeCloseTo(0, 5);
      expect(done.extraGroupYaw).toBeCloseTo(0, 5);
      expect(done.cameraShakeIntensity).toBe(0);
    }

    // Verify Reverse-Evolution Rewind smoothly restores wave=0 for Celebrate Again
    const rwStart = evaluateRewindFrame(0.0, false);
    const rwMid = evaluateRewindFrame(0.5, false);
    const rwEnd = evaluateRewindFrame(1.0, false);
    const hold = evaluateRewindFrame(0.5, true);

    expect(rwStart.shaderWaveProgress).toBeCloseTo(1, 3);
    expect(rwMid.shaderWaveProgress).toBeLessThan(0.7);
    expect(rwEnd.shaderWaveProgress).toBeCloseTo(0, 3);
    expect(hold.phase).toBe("anticipation");
    expect(hold.shaderWaveProgress).toBe(0);
  });
});
