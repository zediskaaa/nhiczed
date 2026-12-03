"use client";

import type {
  BrokenDownDuration,
  CountdownMode,
  MilestoneIdentity,
} from "@/lib/timepiece-engine";

interface CountdownReadoutProps {
  mode: CountdownMode;
  milestone: MilestoneIdentity;
  countdown: BrokenDownDuration;
}

function SmoothPair({ value }: { value: string }) {
  const tens = value[0] ?? "0";
  const ones = value[1] ?? "0";

  return (
    <span className="inline-flex" suppressHydrationWarning>
      <span key={`t-${tens}`} className="inline-block animate-digit-tick" suppressHydrationWarning>
        {tens}
      </span>
      <span key={`o-${ones}`} className="inline-block animate-digit-tick" suppressHydrationWarning>
        {ones}
      </span>
    </span>
  );
}

export function CountdownReadout({
  mode,
  milestone,
  countdown,
}: CountdownReadoutProps) {
  const isCelebration = mode === "celebration";

  const heading = isCelebration
    ? milestone.kind === "anniversary"
      ? "ANNIVERSARY DAY"
      : "MONTHSARY DAY"
    : milestone.kind === "anniversary"
      ? "NEXT ANNIVERSARY"
      : "NEXT MONTHSARY";

  const srSummary = isCelebration
    ? `${heading}: ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds remaining.`
    : `${heading}: ${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds remaining.`;

  return (
    <div
      role="timer"
      aria-label={srSummary}
      className="relative flex flex-col items-center text-center select-none"
    >
      {/* Subtle atmospheric contrast veil behind floating typography (no visible box or border) */}
      <div
        className="pointer-events-none absolute -inset-x-12 -inset-y-8 rounded-full blur-2xl opacity-65"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(8, 10, 12, 0.72) 0%, rgba(8, 10, 12, 0) 72%)",
        }}
        aria-hidden="true"
      />

      {/* Minimal Milestone Heading */}
      <p className="relative text-[11px] sm:text-[13px] font-normal uppercase tracking-[0.34em] text-[var(--text-secondary)]">
        {heading}
      </p>

      {/* Prominent Lightweight Floating Countdown */}
      {isCelebration ? (
        <div className="relative mt-3 sm:mt-4 countdown-digits font-extralight tracking-[0.03em] text-[var(--text-primary)] leading-none text-[clamp(2.9rem,9vw,6.25rem)] flex items-baseline justify-center">
          <SmoothPair value={countdown.paddedHours} />
          <span
            className="mx-2.5 sm:mx-5 text-[var(--text-secondary)]/75 font-extralight"
            aria-hidden="true"
          >
            :
          </span>
          <SmoothPair value={countdown.paddedMinutes} />
          <span
            className="mx-2.5 sm:mx-5 text-[var(--text-secondary)]/75 font-extralight"
            aria-hidden="true"
          >
            :
          </span>
          <SmoothPair value={countdown.paddedSeconds} />
        </div>
      ) : (
        <div className="relative mt-3 sm:mt-4 countdown-digits font-extralight tracking-[0.025em] text-[var(--text-primary)] leading-none text-[clamp(2.15rem,7.2vw,5.15rem)] flex items-baseline justify-center">
          <SmoothPair value={countdown.paddedDays} />
          <span
            className="mx-1.5 sm:mx-4 text-[var(--text-secondary)]/75 font-extralight"
            aria-hidden="true"
          >
            :
          </span>
          <SmoothPair value={countdown.paddedHours} />
          <span
            className="mx-1.5 sm:mx-4 text-[var(--text-secondary)]/75 font-extralight"
            aria-hidden="true"
          >
            :
          </span>
          <SmoothPair value={countdown.paddedMinutes} />
          <span
            className="mx-1.5 sm:mx-4 text-[var(--text-secondary)]/75 font-extralight"
            aria-hidden="true"
          >
            :
          </span>
          <SmoothPair value={countdown.paddedSeconds} />
        </div>
      )}

      {/* Minimal Unit Indicators */}
      <p
        className="relative mt-4 sm:mt-5 text-[10px] sm:text-[11px] font-normal uppercase tracking-[0.3em] text-[var(--text-muted)]"
        aria-hidden="true"
      >
        {isCelebration
          ? "HOURS  ·  MINUTES  ·  SECONDS"
          : "DAYS  ·  HOURS  ·  MINUTES  ·  SECONDS"}
      </p>
    </div>
  );
}
