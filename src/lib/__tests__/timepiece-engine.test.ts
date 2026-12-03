import { describe, expect, it } from "vitest";
import { MILESTONE_CONFIG, type MilestoneSiteConfig } from "@/config/milestone.config";
import {
  computeDaysTogether,
  evaluateTimepieceState,
  formatOrdinal,
  formatStartDateShortUpper,
  zonedWallClockToEpochMs,
} from "@/lib/timepiece-engine";

describe("Manila Milestone Horological Countdown Engine", () => {
  it("converts Asia/Manila midnight on October 3 to exact UTC-8h timestamp regardless of host timezone", () => {
    const oct3MidnightManila = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    // 2026-10-03 00:00:00+08:00 === 2026-10-02T16:00:00.000Z
    expect(new Date(oct3MidnightManila).toISOString()).toBe(
      "2026-10-02T16:00:00.000Z"
    );
  });

  it("remains in Normal Countdown Mode 1 millisecond before midnight on the 3rd with Celebrate locked", () => {
    const oct3Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const state = evaluateTimepieceState(oct3Midnight - 1);

    expect(state.mode).toBe("normal");
    expect(state.isCelebrateUnlocked).toBe(false);
    expect(state.milestone.kind).toBe("anniversary");
    expect(state.countdown.paddedDays).toBe("00");
    expect(state.countdown.paddedHours).toBe("00");
    expect(state.countdown.paddedMinutes).toBe("00");
    expect(state.countdown.paddedSeconds).toBe("01");
  });

  it("transitions at exact 12:00:00.000 AM on October 3 into Anniversary Celebration Day Mode showing 23:59:59", () => {
    const oct3Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const state = evaluateTimepieceState(oct3Midnight);

    expect(state.mode).toBe("celebration");
    expect(state.isCelebrateUnlocked).toBe(true);
    expect(state.milestone.kind).toBe("anniversary");
    expect(state.milestone.celebrationHeadline).toBe("ANNIVERSARY DAY");
    expect(state.countdown.paddedHours).toBe("23");
    expect(state.countdown.paddedMinutes).toBe("59");
    expect(state.countdown.paddedSeconds).toBe("59");
    expect(state.dialProgressRatio).toBeCloseTo(1, 5);
  });

  it("treats every non-October 3rd as Monthsary Day and decreases celebration progress accurately", () => {
    const dec3Midday = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 12, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const state = evaluateTimepieceState(dec3Midday);

    expect(state.mode).toBe("celebration");
    expect(state.isCelebrateUnlocked).toBe(true);
    expect(state.milestone.kind).toBe("monthsary");
    expect(state.milestone.celebrationHeadline).toBe("MONTHSARY DAY");
    // Exactly 12 hours left -> 11:59:59
    expect(state.countdown.paddedHours).toBe("11");
    expect(state.countdown.paddedMinutes).toBe("59");
    expect(state.countdown.paddedSeconds).toBe("59");
    expect(state.dialProgressRatio).toBeCloseTo(0.5, 4);
  });

  it("automatically ends Celebration Day Mode at exact 12:00:00.000 AM on the 4th and rolls to next month", () => {
    const oct4Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 4, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );

    const oneMsBeforeEnd = evaluateTimepieceState(oct4Midnight - 1);
    expect(oneMsBeforeEnd.mode).toBe("celebration");
    expect(oneMsBeforeEnd.countdown.paddedHours).toBe("00");
    expect(oneMsBeforeEnd.countdown.paddedMinutes).toBe("00");
    expect(oneMsBeforeEnd.countdown.paddedSeconds).toBe("00");

    const atExactEnd = evaluateTimepieceState(oct4Midnight);
    expect(atExactEnd.mode).toBe("normal");
    expect(atExactEnd.isCelebrateUnlocked).toBe(false);
    expect(atExactEnd.milestone.kind).toBe("monthsary");
    expect(atExactEnd.milestone.month).toBe(11); // November 3
    expect(atExactEnd.milestone.year).toBe(2026);
  });

  it("cleanly handles December 4 -> January 3 year rollover", () => {
    const dec4Morning = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 4, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const state = evaluateTimepieceState(dec4Morning);

    expect(state.mode).toBe("normal");
    expect(state.milestone.year).toBe(2027);
    expect(state.milestone.month).toBe(1);
    expect(state.milestone.day).toBe(3);
    expect(state.milestone.kind).toBe("monthsary");
  });

  it("dynamically calculates exact completed calendar months and years from October 3, 2025 in Asia/Manila", () => {
    const dec3_2026 = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 12, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const jan3_2027 = zonedWallClockToEpochMs(
      { year: 2027, month: 1, day: 3, hour: 12, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const feb3_2027 = zonedWallClockToEpochMs(
      { year: 2027, month: 2, day: 3, hour: 12, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const oct3_2027 = zonedWallClockToEpochMs(
      { year: 2027, month: 10, day: 3, hour: 12, minute: 0, second: 0 },
      "Asia/Manila"
    );

    // December 3, 2026 -> 14th Monthsary, 1 Year · 2 Months (previous: 13)
    const dec = evaluateTimepieceState(dec3_2026);
    expect(dec.milestone.completedMonths).toBe(14);
    expect(dec.milestone.completedYears).toBe(1);
    expect(dec.milestone.remainingMonthsAfterYears).toBe(2);
    expect(dec.milestone.ordinalCount).toBe(14);
    expect(dec.milestone.previousOrdinalCount).toBe(13);
    expect(dec.milestone.ordinalLabel).toBe("14th");
    expect(dec.milestone.ordinalSuffix).toBe("th");
    expect(dec.milestone.formattedDateUpper).toBe("DECEMBER 3, 2026");
    expect(dec.milestone.durationDisplayLabel).toBe("1 Year · 2 Months");

    // January 3, 2027 -> 15th Monthsary, 1 Year · 3 Months
    const jan = evaluateTimepieceState(jan3_2027);
    expect(jan.milestone.ordinalLabel).toBe("15th");
    expect(jan.milestone.previousOrdinalCount).toBe(14);
    expect(jan.milestone.durationDisplayLabel).toBe("1 Year · 3 Months");

    // February 3, 2027 -> 16th Monthsary, 1 Year · 4 Months
    const feb = evaluateTimepieceState(feb3_2027);
    expect(feb.milestone.ordinalLabel).toBe("16th");
    expect(feb.milestone.durationDisplayLabel).toBe("1 Year · 4 Months");

    // October 3, 2027 -> 2nd Anniversary, 2 Years Together (previous: 1)
    const oct = evaluateTimepieceState(oct3_2027);
    expect(oct.milestone.kind).toBe("anniversary");
    expect(oct.milestone.ordinalCount).toBe(2);
    expect(oct.milestone.previousOrdinalCount).toBe(1);
    expect(oct.milestone.ordinalLabel).toBe("2nd");
    expect(oct.milestone.ordinalSuffix).toBe("nd");
    expect(oct.milestone.formattedDateUpper).toBe("OCTOBER 3, 2027");
    expect(oct.milestone.durationDisplayLabel).toBe("2 Years Together");

    // Explicit null start year still gracefully omits ordinals
    const unnumberedAnniv = evaluateTimepieceState(oct3_2027, {
      ...MILESTONE_CONFIG,
      relationshipStartYear: null,
    });
    expect(unnumberedAnniv.milestone.ordinalCount).toBeNull();
    expect(unnumberedAnniv.milestone.durationDisplayLabel).toBeNull();
  });

  it("formats all English ordinal suffixes dynamically (st, nd, rd, th including teens)", () => {
    expect(formatOrdinal(1)).toBe("1st");
    expect(formatOrdinal(2)).toBe("2nd");
    expect(formatOrdinal(3)).toBe("3rd");
    expect(formatOrdinal(4)).toBe("4th");
    expect(formatOrdinal(11)).toBe("11th");
    expect(formatOrdinal(12)).toBe("12th");
    expect(formatOrdinal(13)).toBe("13th");
    expect(formatOrdinal(14)).toBe("14th");
    expect(formatOrdinal(21)).toBe("21st");
    expect(formatOrdinal(22)).toBe("22nd");
    expect(formatOrdinal(23)).toBe("23rd");
    expect(formatOrdinal(111)).toBe("111th");
  });

  it("computes exact Asia/Manila calendar days together since Oct 3, 2025", () => {
    expect(formatStartDateShortUpper(MILESTONE_CONFIG)).toBe("OCT 3, 2025");

    const oct3_2026 = evaluateTimepieceState(
      zonedWallClockToEpochMs(
        { year: 2026, month: 10, day: 3, hour: 12, minute: 0, second: 0 },
        "Asia/Manila"
      )
    );
    expect(computeDaysTogether(oct3_2026.zonedNow)).toBe(365);

    const dec3_2026 = evaluateTimepieceState(
      zonedWallClockToEpochMs(
        { year: 2026, month: 12, day: 3, hour: 23, minute: 30, second: 0 },
        "Asia/Manila"
      )
    );
    expect(computeDaysTogether(dec3_2026.zonedNow)).toBe(426);

    const dec4_2026 = evaluateTimepieceState(
      zonedWallClockToEpochMs(
        { year: 2026, month: 12, day: 4, hour: 0, minute: 0, second: 1 },
        "Asia/Manila"
      )
    );
    expect(computeDaysTogether(dec4_2026.zonedNow)).toBe(427);
  });
});
