export interface WallClockTime {
  hour: number;
  minute: number;
  second: number;
}

export interface MilestoneVisualBehaviorConfig {
  /** Duration (ms) for mode transitions. */
  modeTransitionDurationMs: number;
  /** Duration (ms) for graceful conclusion if celebration expires at midnight while open. */
  gracefulConclusionDurationMs: number;
}

export interface MilestoneSiteConfig {
  /** Minimalist wordmark displayed in the upper-left corner. */
  brandCrest: string;
  /**
   * Official relationship start year (e.g., 2023).
   * Remains `null` until explicitly provided.
   * Can be set directly here or via `NEXT_PUBLIC_RELATIONSHIP_START_YEAR`.
   */
  relationshipStartYear: number | null;
  /** Official anniversary month (1-12). October = 10. */
  anniversaryMonth: number;
  /** Official monthly & annual milestone day of month (1-28). Every 3rd = 3. */
  milestoneDay: number;
  /** Authoritative IANA timezone used internally for all milestone calculations. */
  timezone: string;
  /** Wall-clock time in `timezone` when Celebration Day Mode activates on `milestoneDay`. */
  activationTime: WallClockTime;
  /** Number of calendar days after `milestoneDay` when Celebration Day Mode expires. */
  expirationDayOffset: number;
  /** Wall-clock time in `timezone` when Celebration Day Mode ends on `milestoneDay + expirationDayOffset`. */
  expirationTime: WallClockTime;
  /** Optional explicit duration override in milliseconds. */
  celebrationDurationOverrideMs: number | null;
  /** Persistent deterministic seed governing the non-predictable monthly material progression. */
  materialProgressionSeed: string;
  /** Choreographed transition timing configuration. */
  visualBehavior: MilestoneVisualBehaviorConfig;
}

function parseConfiguredStartYear(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < 1900 || parsed > 2999) {
    return null;
  }
  return parsed;
}

export const MILESTONE_CONFIG: MilestoneSiteConfig = {
  brandCrest: "NHIC & ZED",
  /**
   * Official relationship start date: October 3, 2025 (Asia/Manila).
   * Still overridable via NEXT_PUBLIC_RELATIONSHIP_START_YEAR if needed.
   */
  relationshipStartYear:
    parseConfiguredStartYear(process.env.NEXT_PUBLIC_RELATIONSHIP_START_YEAR) ??
    2025,
  anniversaryMonth: 10, // October 3 — Annual Anniversary Priority
  milestoneDay: 3, // Every 3rd day of the month
  timezone: "Asia/Manila",
  activationTime: {
    hour: 0,
    minute: 0,
    second: 0,
  },
  expirationDayOffset: 1, // Ends on the 4th at 12:00 AM
  expirationTime: {
    hour: 0,
    minute: 0,
    second: 0,
  },
  celebrationDurationOverrideMs: null,
  materialProgressionSeed: "nhiczed-sovereign-v1",
  visualBehavior: {
    modeTransitionDurationMs: 900,
    gracefulConclusionDurationMs: 3200,
  },
};
