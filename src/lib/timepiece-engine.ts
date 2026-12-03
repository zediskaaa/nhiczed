import {
  MILESTONE_CONFIG,
  type MilestoneSiteConfig,
} from "@/config/milestone.config";

export type CountdownMode = "normal" | "celebration";
export type MilestoneKind = "monthsary" | "anniversary";

export interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

export interface MilestoneIdentity {
  /** Unique deterministic key, e.g. "2026-10" or "2026-12" */
  key: string;
  kind: MilestoneKind;
  year: number;
  month: number;
  day: number;
  monthName: string;
  /** Uppercase ceremonial date label, e.g. "DECEMBER 3, 2026". */
  formattedDateUpper: string;
  /** Exact completed calendar months since relationship start date (e.g. 14 on Dec 3, 2026). */
  completedMonths: number | null;
  /** Exact completed relationship years (e.g. 1 on Dec 3, 2026; 2 on Oct 3, 2027). */
  completedYears: number | null;
  /** Remaining calendar months after completed years (e.g. 2 on Dec 3, 2026; 0 on Oct 3, 2027). */
  remainingMonthsAfterYears: number | null;
  /** Ordinal count (years for anniversary, months for monthsary) when start year is configured; null otherwise. */
  ordinalCount: number | null;
  /** Preceding milestone count for cinematic reveal transition (e.g. 13 -> 14 or 1 -> 2). */
  previousOrdinalCount: number | null;
  /** Ordinal suffix only ("st", "nd", "rd", "th") when available; null otherwise. */
  ordinalSuffix: string | null;
  /** Formatted ordinal string such as "14th" or "2nd" when available; null otherwise. */
  ordinalLabel: string | null;
  /** Clean duration string, e.g. "1 Year · 2 Months" or "2 Years Together". */
  durationDisplayLabel: string | null;
  /** Primary ceremonial headline for Celebration Day Mode, e.g. "ANNIVERSARY DAY" or "MONTHSARY DAY". */
  celebrationHeadline: string;
  /** Refined designation subtitle, e.g. "14th Monthsary · December 3, 2026". */
  designationLabel: string;
  /** Upcoming target label used during Normal Countdown Mode. */
  upcomingTargetLabel: string;
  /** Formatted expiration label, e.g. "December 4 · 12:00 AM". */
  expirationSummary: string;
}

export interface MilestoneWindow {
  identity: MilestoneIdentity;
  activationEpochMs: number;
  expirationEpochMs: number;
  durationMs: number;
}

export interface BrokenDownDuration {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  paddedDays: string;
  paddedHours: string;
  paddedMinutes: string;
  paddedSeconds: string;
}

export interface EditionMonthCoord {
  key: string; // "YYYY-MM"
  year: number;
  month: number;
}

export interface TimepieceSnapshot {
  /** Authoritative Unix timestamp (ms) evaluated. */
  nowMs: number;
  /** Current calendar wall-clock in configured timezone (Asia/Manila). */
  zonedNow: ZonedDateParts;
  /** Formatted Manila live clock string (e.g. "17:05:40" / "5:05:40 PM"). */
  manilaClock24: string;
  manilaDateLabel: string;
  /** Current countdown operating mode. */
  mode: CountdownMode;
  /** Active milestone during Celebration Day Mode, or next upcoming milestone during Normal Mode. */
  milestone: MilestoneIdentity;
  /** Active or next milestone window timestamps. */
  window: MilestoneWindow;
  /**
   * Authoritative Relationship Month Edition currently in effect (persists from 12:00 AM on the 3rd
   * until 12:00 AM on the next month's 3rd).
   */
  activeEdition: EditionMonthCoord;
  /** The immediately preceding Relationship Month Edition (used as source material during evolution). */
  previousEdition: EditionMonthCoord;
  /** Whether the Celebrate pusher is unlocked and interactive. */
  isCelebrateUnlocked: boolean;
  /** Milliseconds remaining until celebration ends (in celebration mode) or until celebration starts (in normal mode). */
  remainingMs: number;
  /**
   * Dial progress ratio in [0, 1]:
   * - In Celebration Day Mode: remaining portion of the celebration day (1.0 at 12:00 AM on 3rd -> 0.0 at 12:00 AM on 4th).
   * - In Normal Mode: elapsed cycle progress from the previous celebration's end toward the upcoming milestone's start.
   */
  dialProgressRatio: number;
  /** Broken-down digits for the horological apertures. */
  countdown: BrokenDownDuration;
  /** Exact Unix epoch (ms) when the next mode boundary occurs (for zero-drift timer scheduling). */
  nextTransitionEpochMs: number;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * Returns the full English month name for 1-based month [1..12].
 */
export function getMonthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? "";
}

/**
 * Computes exact completed calendar days together in the configured timezone
 * from `(relationshipStartYear, anniversaryMonth, milestoneDay)` to `zonedNow`.
 * Pure & deterministic — zero host-timezone or DST drift.
 */
export function computeDaysTogether(
  zonedNow: ZonedDateParts,
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): number | null {
  if (config.relationshipStartYear === null) return null;
  const startUtc = Date.UTC(
    config.relationshipStartYear,
    config.anniversaryMonth - 1,
    config.milestoneDay
  );
  const nowUtc = Date.UTC(zonedNow.year, zonedNow.month - 1, zonedNow.day);
  const diffDays = Math.floor((nowUtc - startUtc) / 86_400_000);
  return diffDays >= 0 ? diffDays : null;
}

/**
 * Formats the relationship start date in concise uppercase horological form (e.g. "OCT 3, 2025").
 */
export function formatStartDateShortUpper(
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): string | null {
  if (config.relationshipStartYear === null) return null;
  const fullMonth = MONTH_NAMES[config.anniversaryMonth - 1];
  if (!fullMonth) return null;
  return `${fullMonth.slice(0, 3).toUpperCase()} ${config.milestoneDay}, ${config.relationshipStartYear}`;
}

// Cache Intl.DateTimeFormat instances by timezone for fast per-second lookups
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let cached = formatterCache.get(timeZone);
  if (!cached) {
    cached = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, cached);
  }
  return cached;
}

/**
 * Extracts exact calendar components in the target IANA timezone (`Asia/Manila`)
 * from an absolute Unix timestamp (`epochMs`), independent of the browser's local timezone.
 */
export function getZonedDateParts(
  epochMs: number,
  timeZone: string = MILESTONE_CONFIG.timezone
): ZonedDateParts {
  const parts = getPartsFormatter(timeZone).formatToParts(new Date(epochMs));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    switch (part.type) {
      case "year":
        year = Number.parseInt(part.value, 10);
        break;
      case "month":
        month = Number.parseInt(part.value, 10);
        break;
      case "day":
        day = Number.parseInt(part.value, 10);
        break;
      case "hour": {
        const parsedHour = Number.parseInt(part.value, 10);
        hour = parsedHour === 24 ? 0 : parsedHour;
        break;
      }
      case "minute":
        minute = Number.parseInt(part.value, 10);
        break;
      case "second":
        second = Number.parseInt(part.value, 10);
        break;
    }
  }

  return { year, month, day, hour, minute, second };
}

/**
 * Converts a calendar wall-clock date/time in `timeZone` (`Asia/Manila`) into an
 * authoritative UTC Unix epoch timestamp in milliseconds.
 * Uses two-pass offset refinement so it works accurately for fixed-offset zones (UTC+8)
 * as well as any custom configured DST-observing timezone.
 */
export function zonedWallClockToEpochMs(
  target: ZonedDateParts,
  timeZone: string = MILESTONE_CONFIG.timezone
): number {
  const utcNominal = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    target.hour,
    target.minute,
    target.second,
    0
  );

  const firstPass = getZonedDateParts(utcNominal, timeZone);
  const firstObservedUtc = Date.UTC(
    firstPass.year,
    firstPass.month - 1,
    firstPass.day,
    firstPass.hour,
    firstPass.minute,
    firstPass.second,
    0
  );
  const firstOffsetMs = firstObservedUtc - utcNominal;
  const candidateEpoch = utcNominal - firstOffsetMs;

  const secondPass = getZonedDateParts(candidateEpoch, timeZone);
  const secondObservedUtc = Date.UTC(
    secondPass.year,
    secondPass.month - 1,
    secondPass.day,
    secondPass.hour,
    secondPass.minute,
    secondPass.second,
    0
  );
  const secondOffsetMs = secondObservedUtc - candidateEpoch;

  return utcNominal - secondOffsetMs;
}

export function getOrdinalSuffix(n: number): string {
  const abs = Math.abs(Math.floor(n));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return "th";
  }
  switch (abs % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

export function formatOrdinal(n: number): string {
  return `${n}${getOrdinalSuffix(n)}`;
}

export function formatRelationshipDuration(
  completedYears: number,
  remainingMonths: number,
  isAnniversary: boolean
): string {
  const yearWord = completedYears === 1 ? "Year" : "Years";
  const monthWord = remainingMonths === 1 ? "Month" : "Months";

  if (isAnniversary && completedYears > 0 && remainingMonths === 0) {
    return `${completedYears} ${yearWord} Together`;
  }
  if (completedYears > 0 && remainingMonths > 0) {
    return `${completedYears} ${yearWord} · ${remainingMonths} ${monthWord}`;
  }
  if (completedYears > 0) {
    return `${completedYears} ${yearWord} Together`;
  }
  return `${remainingMonths} ${monthWord} Together`;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

function formatWallClock12h(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad2(minute)} ${period}`;
}

function shiftYearMonth(
  year: number,
  month: number,
  monthDelta: number
): { year: number; month: number } {
  const zeroBased = year * 12 + (month - 1) + monthDelta;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = (((zeroBased % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

/**
 * Resolves the milestone designation for a given `(year, month)` in `Asia/Manila`.
 * Enforces Anniversary Priority on October 3 (`month === config.anniversaryMonth`).
 */
export function resolveMilestoneIdentity(
  year: number,
  month: number,
  expirationZoned: ZonedDateParts,
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): MilestoneIdentity {
  const isAnniversary = month === config.anniversaryMonth;
  const kind: MilestoneKind = isAnniversary ? "anniversary" : "monthsary";
  const monthName = MONTH_NAMES[month - 1] ?? "Month";
  const expirationMonthName = MONTH_NAMES[expirationZoned.month - 1] ?? monthName;
  const key = `${year}-${pad2(month)}`;
  const formattedDateUpper = `${monthName.toUpperCase()} ${config.milestoneDay}, ${year}`;

  let completedMonths: number | null = null;
  let completedYears: number | null = null;
  let remainingMonthsAfterYears: number | null = null;
  let ordinalCount: number | null = null;
  let previousOrdinalCount: number | null = null;
  let durationDisplayLabel: string | null = null;

  if (config.relationshipStartYear !== null) {
    // Exact completed calendar months from (startYear, anniversaryMonth, milestoneDay)
    const elapsedCalendarMonths =
      (year - config.relationshipStartYear) * 12 +
      (month - config.anniversaryMonth);

    if (elapsedCalendarMonths > 0) {
      completedMonths = elapsedCalendarMonths;
      completedYears = Math.floor(elapsedCalendarMonths / 12);
      remainingMonthsAfterYears = elapsedCalendarMonths % 12;

      if (isAnniversary) {
        ordinalCount = completedYears > 0 ? completedYears : null;
      } else {
        ordinalCount = completedMonths;
      }

      if (ordinalCount !== null) {
        previousOrdinalCount = Math.max(0, ordinalCount - 1);
      }

      durationDisplayLabel = formatRelationshipDuration(
        completedYears,
        remainingMonthsAfterYears,
        isAnniversary
      );
    }
  }

  const ordinalSuffix =
    ordinalCount !== null ? getOrdinalSuffix(ordinalCount) : null;
  const ordinalLabel =
    ordinalCount !== null ? formatOrdinal(ordinalCount) : null;

  const celebrationHeadline = isAnniversary
    ? "ANNIVERSARY DAY"
    : "MONTHSARY DAY";

  const designationLabel = isAnniversary
    ? ordinalLabel
      ? `${ordinalLabel} Annual Anniversary · ${monthName} ${config.milestoneDay}, ${year}`
      : `Annual Anniversary · ${monthName} ${config.milestoneDay}, ${year}`
    : ordinalLabel
      ? `${ordinalLabel} Monthsary · ${monthName} ${config.milestoneDay}, ${year}`
      : `Monthly Monthsary · ${monthName} ${config.milestoneDay}, ${year}`;

  const upcomingTargetLabel = isAnniversary
    ? ordinalLabel
      ? `Next Milestone · ${ordinalLabel} Anniversary (${monthName} ${config.milestoneDay})`
      : `Next Milestone · Annual Anniversary (${monthName} ${config.milestoneDay})`
    : ordinalLabel
      ? `Next Milestone · ${ordinalLabel} Monthsary (${monthName} ${config.milestoneDay})`
      : `Next Milestone · ${monthName} Monthsary (${monthName} ${config.milestoneDay})`;

  const expirationTimeText = formatWallClock12h(
    expirationZoned.hour,
    expirationZoned.minute
  );
  const expirationSummary = `${expirationMonthName} ${expirationZoned.day} · ${expirationTimeText}`;

  return {
    key,
    kind,
    year,
    month,
    day: config.milestoneDay,
    monthName,
    formattedDateUpper,
    completedMonths,
    completedYears,
    remainingMonthsAfterYears,
    ordinalCount,
    previousOrdinalCount,
    ordinalSuffix,
    ordinalLabel,
    durationDisplayLabel,
    celebrationHeadline,
    designationLabel,
    upcomingTargetLabel,
    expirationSummary,
  };
}

/**
 * Builds the exact activation and expiration UTC timestamps for a `(year, month)` milestone.
 */
export function buildMilestoneWindow(
  year: number,
  month: number,
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): MilestoneWindow {
  const activationEpochMs = zonedWallClockToEpochMs(
    {
      year,
      month,
      day: config.milestoneDay,
      hour: config.activationTime.hour,
      minute: config.activationTime.minute,
      second: config.activationTime.second,
    },
    config.timezone
  );

  let expirationEpochMs: number;
  if (
    config.celebrationDurationOverrideMs !== null &&
    config.celebrationDurationOverrideMs > 0
  ) {
    expirationEpochMs =
      activationEpochMs + config.celebrationDurationOverrideMs;
  } else {
    // Normalize calendar date in UTC so day offsets cleanly roll across short months if configured
    const normalizedExpDate = new Date(
      Date.UTC(
        year,
        month - 1,
        config.milestoneDay + config.expirationDayOffset
      )
    );
    expirationEpochMs = zonedWallClockToEpochMs(
      {
        year: normalizedExpDate.getUTCFullYear(),
        month: normalizedExpDate.getUTCMonth() + 1,
        day: normalizedExpDate.getUTCDate(),
        hour: config.expirationTime.hour,
        minute: config.expirationTime.minute,
        second: config.expirationTime.second,
      },
      config.timezone
    );
  }

  const durationMs = Math.max(1000, expirationEpochMs - activationEpochMs);
  const expirationZoned = getZonedDateParts(expirationEpochMs, config.timezone);
  const identity = resolveMilestoneIdentity(
    year,
    month,
    expirationZoned,
    config
  );

  return {
    identity,
    activationEpochMs,
    expirationEpochMs,
    durationMs,
  };
}

export function breakDownSeconds(
  totalSeconds: number,
  includeDays: boolean
): BrokenDownDuration {
  const clamped = Math.max(0, Math.floor(totalSeconds));

  if (includeDays) {
    const days = Math.floor(clamped / 86400);
    const hours = Math.floor((clamped % 86400) / 3600);
    const minutes = Math.floor((clamped % 3600) / 60);
    const seconds = clamped % 60;
    return {
      totalSeconds: clamped,
      days,
      hours,
      minutes,
      seconds,
      paddedDays: pad2(days),
      paddedHours: pad2(hours),
      paddedMinutes: pad2(minutes),
      paddedSeconds: pad2(seconds),
    };
  }

  // 24-hour Celebration Day Countdown Mode (HH : MM : SS)
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  return {
    totalSeconds: clamped,
    days: 0,
    hours,
    minutes,
    seconds,
    paddedDays: "00",
    paddedHours: pad2(hours),
    paddedMinutes: pad2(minutes),
    paddedSeconds: pad2(seconds),
  };
}

/**
 * Evaluates the complete horological timepiece state for any absolute Unix timestamp `nowMs`.
 * Pure and deterministic: never mutates state or relies on browser-local timezone methods.
 */
export function evaluateTimepieceState(
  nowMs: number,
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): TimepieceSnapshot {
  const zonedNow = getZonedDateParts(nowMs, config.timezone);
  const monthName = MONTH_NAMES[zonedNow.month - 1] ?? "";
  const manilaClock24 = `${pad2(zonedNow.hour)}:${pad2(zonedNow.minute)}:${pad2(zonedNow.second)}`;
  const manilaDateLabel = `${monthName} ${zonedNow.day}, ${zonedNow.year}`;

  const prevMonthCoord = shiftYearMonth(zonedNow.year, zonedNow.month, -1);
  const nextMonthCoord = shiftYearMonth(zonedNow.year, zonedNow.month, 1);

  const candidates: MilestoneWindow[] = [
    buildMilestoneWindow(prevMonthCoord.year, prevMonthCoord.month, config),
    buildMilestoneWindow(zonedNow.year, zonedNow.month, config),
    buildMilestoneWindow(nextMonthCoord.year, nextMonthCoord.month, config),
  ];

  // 1. Check if `nowMs` falls within an active Celebration Day window [activation, expiration)
  for (let i = 0; i < candidates.length; i++) {
    const win = candidates[i];
    if (nowMs >= win.activationEpochMs && nowMs < win.expirationEpochMs) {
      const remainingMs = win.expirationEpochMs - nowMs;
      // At exact 12:00:00.000 AM (remainingMs = 86,400,000), (remainingMs - 1) / 1000 = 86,399 -> 23:59:59
      const celebrationSeconds = Math.max(
        0,
        Math.floor((remainingMs - 1) / 1000)
      );
      const dialProgressRatio = Math.min(
        1,
        Math.max(0, remainingMs / win.durationMs)
      );

      const prevEd = shiftYearMonth(win.identity.year, win.identity.month, -1);

      return {
        nowMs,
        zonedNow,
        manilaClock24,
        manilaDateLabel,
        mode: "celebration",
        milestone: win.identity,
        window: win,
        activeEdition: {
          key: win.identity.key,
          year: win.identity.year,
          month: win.identity.month,
        },
        previousEdition: {
          key: `${prevEd.year}-${pad2(prevEd.month)}`,
          year: prevEd.year,
          month: prevEd.month,
        },
        isCelebrateUnlocked: true,
        remainingMs,
        dialProgressRatio,
        countdown: breakDownSeconds(celebrationSeconds, false),
        nextTransitionEpochMs: win.expirationEpochMs,
      };
    }
  }

  // 2. Otherwise, we are in Normal Countdown Mode: find the earliest upcoming window > nowMs
  let upcomingWindow = candidates[candidates.length - 1];
  let previousWindow = candidates[0];

  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i].activationEpochMs > nowMs) {
      upcomingWindow = candidates[i];
      if (i > 0) {
        previousWindow = candidates[i - 1];
      } else {
        const twoMonthsBack = shiftYearMonth(zonedNow.year, zonedNow.month, -2);
        previousWindow = buildMilestoneWindow(
          twoMonthsBack.year,
          twoMonthsBack.month,
          config
        );
      }
      break;
    }
  }

  const remainingMs = Math.max(0, upcomingWindow.activationEpochMs - nowMs);
  // Use Math.ceil during Normal Countdown so 0.8s before midnight displays 00:00:00:01 instead of 00:00:00:00 while locked
  const normalSeconds = Math.max(1, Math.ceil(remainingMs / 1000));

  const cycleSpanMs = Math.max(
    1,
    upcomingWindow.activationEpochMs - previousWindow.expirationEpochMs
  );
  const elapsedCycleMs = Math.max(0, nowMs - previousWindow.expirationEpochMs);
  const dialProgressRatio = Math.min(1, Math.max(0, elapsedCycleMs / cycleSpanMs));

  const priorEd = shiftYearMonth(
    previousWindow.identity.year,
    previousWindow.identity.month,
    -1
  );

  return {
    nowMs,
    zonedNow,
    manilaClock24,
    manilaDateLabel,
    mode: "normal",
    milestone: upcomingWindow.identity,
    window: upcomingWindow,
    activeEdition: {
      key: previousWindow.identity.key,
      year: previousWindow.identity.year,
      month: previousWindow.identity.month,
    },
    previousEdition: {
      key: `${priorEd.year}-${pad2(priorEd.month)}`,
      year: priorEd.year,
      month: priorEd.month,
    },
    isCelebrateUnlocked: false,
    remainingMs,
    dialProgressRatio,
    countdown: breakDownSeconds(normalSeconds, true),
    nextTransitionEpochMs: upcomingWindow.activationEpochMs,
  };
}
