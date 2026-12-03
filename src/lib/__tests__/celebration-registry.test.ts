import { describe, expect, it } from "vitest";
import {
  CUSTOM_MILESTONE_MODULES,
  DEFAULT_ANNIVERSARY_MODULE,
  DEFAULT_MONTHSARY_MODULE,
  resolveCelebrationModule,
} from "@/celebrations/registry";
import { evaluateTimepieceState, zonedWallClockToEpochMs } from "@/lib/timepiece-engine";

describe("Modular Celebration Registry", () => {
  it("resolves October 3 exclusively to the independent Annual Anniversary module", () => {
    const oct3 = zonedWallClockToEpochMs(
      { year: 2026, month: 10, day: 3, hour: 8, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const snapshot = evaluateTimepieceState(oct3);
    const mod = resolveCelebrationModule(snapshot.milestone);

    expect(mod.id).toBe(DEFAULT_ANNIVERSARY_MODULE.id);
    expect(mod.kind).toBe("anniversary");
  });

  it("resolves ordinary monthly 3rds to the Monthsary module", () => {
    const dec3 = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 17, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const snapshot = evaluateTimepieceState(dec3);
    const mod = resolveCelebrationModule(snapshot.milestone);

    expect(mod.id).toBe(DEFAULT_MONTHSARY_MODULE.id);
    expect(mod.kind).toBe("monthsary");
  });

  it("prioritizes bespoke per-date custom modules when registered", () => {
    const DummyComponent = () => null;
    CUSTOM_MILESTONE_MODULES.push({
      id: "bespoke-2027-02",
      kind: "monthsary",
      match: { year: 2027, month: 2 },
      calibreMovementName: "Bespoke Feb 2027 Movement",
      Component: DummyComponent,
    });

    try {
      const feb3 = zonedWallClockToEpochMs(
        { year: 2027, month: 2, day: 3, hour: 1, minute: 0, second: 0 },
        "Asia/Manila"
      );
      const snapshot = evaluateTimepieceState(feb3);
      const mod = resolveCelebrationModule(snapshot.milestone);
      expect(mod.id).toBe("bespoke-2027-02");
    } finally {
      CUSTOM_MILESTONE_MODULES.pop();
    }
  });
});
