import { AnniversaryCelebration } from "@/celebrations/modules/AnniversaryCelebration";
import { MonthsaryCelebration } from "@/celebrations/modules/MonthsaryCelebration";
import type { CelebrationModuleDefinition } from "@/celebrations/types";
import type { MilestoneIdentity } from "@/lib/timepiece-engine";

/**
 * Modular Celebration Registry
 * ----------------------------------------------------------------------------
 * Each monthsary or annual anniversary celebration can be customized, replaced,
 * or added independently without modifying the timepiece dial or countdown engine.
 *
 * Resolution Priority:
 * 1. Exact date/ordinal override in `CUSTOM_MILESTONE_MODULES` (e.g. `{ year: 2027, month: 10 }`
 *    or `{ kind: "monthsary", match: { year: 2027, month: 1 } }`).
 * 2. Default Annual Anniversary Module (`AnniversaryCelebration`) on October 3.
 * 3. Default Monthly Monthsary Module (`MonthsaryCelebration`) on every other 3rd.
 */
export const CUSTOM_MILESTONE_MODULES: CelebrationModuleDefinition[] = [
  // Register bespoke per-date or per-ordinal celebration modules here.
  // Example:
  // {
  //   id: "monthsary-2027-01-bespoke",
  //   kind: "monthsary",
  //   match: { year: 2027, month: 1 },
  //   calibreMovementName: "Calibre I · New Year Monthsary Edition",
  //   Component: CustomJan2027Celebration,
  // },
];

export const DEFAULT_ANNIVERSARY_MODULE: CelebrationModuleDefinition = {
  id: "default-annual-anniversary",
  kind: "anniversary",
  calibreMovementName: "Sovereign Calibre X·III · Annual Anniversary",
  Component: AnniversaryCelebration,
};

export const DEFAULT_MONTHSARY_MODULE: CelebrationModuleDefinition = {
  id: "default-monthly-monthsary",
  kind: "monthsary",
  calibreMovementName: "Complication Mensis · Monthly Milestone",
  Component: MonthsaryCelebration,
};

export function resolveCelebrationModule(
  milestone: MilestoneIdentity
): CelebrationModuleDefinition {
  // 1. Check specific custom overrides matching kind + year/month/ordinal
  for (let i = 0; i < CUSTOM_MILESTONE_MODULES.length; i++) {
    const candidate = CUSTOM_MILESTONE_MODULES[i];
    if (candidate.kind !== milestone.kind) continue;
    if (!candidate.match) continue;

    const yearMatches =
      candidate.match.year === undefined ||
      candidate.match.year === milestone.year;
    const monthMatches =
      candidate.match.month === undefined ||
      candidate.match.month === milestone.month;
    const ordinalMatches =
      candidate.match.ordinalCount === undefined ||
      (milestone.ordinalCount !== null &&
        candidate.match.ordinalCount === milestone.ordinalCount);

    if (yearMatches && monthMatches && ordinalMatches) {
      return candidate;
    }
  }

  // 2. Enforce October 3 Anniversary Priority vs Monthly Monthsary
  if (milestone.kind === "anniversary") {
    return DEFAULT_ANNIVERSARY_MODULE;
  }

  return DEFAULT_MONTHSARY_MODULE;
}
