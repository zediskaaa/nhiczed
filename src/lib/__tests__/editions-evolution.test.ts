import { describe, expect, it } from "vitest";
import { resolveEditionForYearMonth } from "@/editions/catalog";
import { EVOLUTION_STYLE_MODULES } from "@/editions/evolution-choreography";
import {
  evaluateTimepieceState,
  zonedWallClockToEpochMs,
} from "@/lib/timepiece-engine";

describe("Monthly Evolution Timeline & Edition Catalog", () => {
  it("switches activeEdition at midnight on the 3rd and retains the newly evolved edition after the celebration day ends", () => {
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
    const jan2BeforeNext = zonedWallClockToEpochMs(
      { year: 2027, month: 1, day: 2, hour: 23, minute: 59, second: 59 },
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

    // Celebration ends Dec 4 12:00 AM -> normal mode resumes, while evolved 2026-12 sculpture stays active all month
    const onDec4 = evaluateTimepieceState(dec4AfterCelebration);
    expect(onDec4.mode).toBe("normal");
    expect(onDec4.activeEdition.key).toBe("2026-12");

    const onJan2 = evaluateTimepieceState(jan2BeforeNext);
    expect(onJan2.mode).toBe("normal");
    expect(onJan2.activeEdition.key).toBe("2026-12");

    // Evolves to 2027-01 at Jan 3 12:00 AM
    const onJan3 = evaluateTimepieceState(jan3Midnight);
    expect(onJan3.mode).toBe("celebration");
    expect(onJan3.activeEdition.key).toBe("2027-01");
    expect(onJan3.previousEdition.key).toBe("2026-12");
  });

  it("assigns Sovereign Anniversary editions with inner ring and anniversary choreography on October 3", () => {
    const oct2026 = resolveEditionForYearMonth(2026, 10);
    const oct2029 = resolveEditionForYearMonth(2029, 10);

    expect(oct2026.hasInnerSovereignRing).toBe(true);
    expect(oct2026.evolutionStyle).toBe("sovereign-anniversary");

    expect(oct2029.hasInnerSovereignRing).toBe(true);
    expect(oct2029.evolutionStyle).toBe("sovereign-anniversary");
    expect(oct2029.primaryMaterial.color).not.toBe(oct2026.primaryMaterial.color);
  });

  it("does not repeat the same 12 monthly editions across consecutive years", () => {
    const apr2028 = resolveEditionForYearMonth(2028, 4);
    const apr2029 = resolveEditionForYearMonth(2029, 4);
    const apr2030 = resolveEditionForYearMonth(2030, 4);

    expect(apr2028.primaryMaterial.color).not.toBe(apr2029.primaryMaterial.color);
    expect(apr2029.primaryMaterial.color).not.toBe(apr2030.primaryMaterial.color);
  });

  it("progresses cleanly through all 5 phases across every evolution choreography module", () => {
    for (const mod of Object.values(EVOLUTION_STYLE_MODULES)) {
      const p1 = mod.evaluateFrame(0.1);
      const p2 = mod.evaluateFrame(0.3);
      const p3 = mod.evaluateFrame(0.52);
      const p4 = mod.evaluateFrame(0.78);
      const p5 = mod.evaluateFrame(0.92);
      const done = mod.evaluateFrame(1.0);

      expect(p1.phase).toBe("awakening");
      expect(p1.awakeningEnergy).toBeGreaterThan(0);

      expect(p2.phase).toBe("activation");
      expect(p2.shaderWaveProgress).toBeGreaterThan(0);
      expect(p2.shaderWaveProgress).toBeLessThan(1);

      expect(p3.phase).toBe("physical-evolution");
      expect(p3.ringSeparationZ).toBeGreaterThan(0);

      expect(p4.phase).toBe("completion");
      expect(p5.phase).toBe("final-reveal");

      expect(done.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(done.ringSeparationZ).toBeCloseTo(0, 5);
    }
  });
});
