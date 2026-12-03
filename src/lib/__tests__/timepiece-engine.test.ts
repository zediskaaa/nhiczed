import { describe, expect, it } from "vitest";
import { MILESTONE_CONFIG, type MilestoneSiteConfig } from "@/config/milestone.config";
import {
  evaluateTimepieceState,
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

  it("computes ordinal years and months when relationshipStartYear is configured, and omits ordinals when null", () => {
    const oct3_2026 = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 3, hour: 9, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const dec3_2026 = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 9, minute: 0, second: 0 },
      "Asia/Manila"
    );

    // Default null start year
    const unnumberedAnniv = evaluateTimepieceState(oct3_2026, {
      ...MILESTONE_CONFIG,
      relationshipStartYear: null,
    });
    expect(unnumberedAnniv.milestone.ordinalCount).toBeNull();
    expect(unnumberedAnniv.milestone.designationLabel).toBe(
      "Annual Anniversary · October 3, 2026"
    );

    // Configured start year: 2024
    const withStartYear: MilestoneSiteConfig = {
      ...MILESTONE_CONFIG,
      relationshipStartYear: 2024,
    };
    const numberedAnniv = evaluateTimepieceState(oct3_2026, withStartYear);
    expect(numberedAnniv.milestone.ordinalLabel).toBe("2nd");
    expect(numberedAnniv.milestone.designationLabel).toBe(
      "2nd Annual Anniversary · October 3, 2026"
    );

    const numberedMonthsary = evaluateTimepieceState(dec3_2026, withStartYear);
    expect(numberedMonthsary.milestone.ordinalLabel).toBe("26th");
    expect(numberedMonthsary.milestone.designationLabel).toBe(
      "26th Monthsary · December 3, 2026"
    );
  });
});
