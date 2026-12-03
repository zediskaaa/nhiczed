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
  isHidden?: boolean;
}

function SmoothPair({ value }: { value: string }) {
  const tens = value[0] ?? "0";
  const ones = value[1] ?? "0";

  return (
    <span className="inline-flex" suppressHydrationWarning>
      <span
        key={`t-${tens}`}
        className="inline-block animate-digit-tick"
        suppressHydrationWarning
      >
        {tens}
      </span>
      <span
        key={`o-${ones}`}
        className="inline-block animate-digit-tick"
        suppressHydrationWarning
      >
        {ones}
      </span>
    </span>
  );
}

const EASE_OUT_CINEMA = "cubic-bezier(0.22, 1, 0.36, 1)";

export function CountdownReadout({
  mode,
  milestone,
  countdown,
  isHidden = false,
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
      aria-hidden={isHidden}
      className="relative flex flex-col items-center text-center select-none"
    >
      {/* Subtle atmospheric contrast veil behind floating typography (dissolves out cleanly in cinematic state) */}
      <div
        className="pointer-events-none absolute -inset-x-12 -inset-y-8 rounded-full blur-2xl transition-opacity duration-500"
        style={{
          opacity: isHidden ? 0 : 0.65,
          background:
            "radial-gradient(ellipse at center, rgba(8, 10, 12, 0.72) 0%, rgba(8, 10, 12, 0) 72%)",
        }}
        aria-hidden="true"
      />

      {/* Staggered Layer 1: Milestone Heading (Unmasks first in Phase 4 Interface Reveal) */}
      <p
        className="relative text-[11px] sm:text-[13px] font-normal uppercase tracking-[0.34em] text-[var(--text-secondary)] will-change-[opacity,transform,filter]"
        style={{
          transitionProperty: "opacity, transform, filter",
          transitionDuration: isHidden ? "360ms" : "680ms",
          transitionDelay: isHidden ? "0ms" : "80ms",
          transitionTimingFunction: EASE_OUT_CINEMA,
          opacity: isHidden ? 0 : 1,
          transform: isHidden ? "translateY(10px)" : "translateY(0px)",
          filter: isHidden ? "blur(6px)" : "blur(0px)",
        }}
      >
        {heading}
      </p>

      {/* Staggered Layer 2: Prominent Floating Countdown (Second in Phase 4 cascade) */}
      <div
        className="relative will-change-[opacity,transform,filter]"
        style={{
          transitionProperty: "opacity, transform, filter",
          transitionDuration: isHidden ? "390ms" : "760ms",
          transitionDelay: isHidden ? "55ms" : "200ms",
          transitionTimingFunction: EASE_OUT_CINEMA,
          opacity: isHidden ? 0 : 1,
          transform: isHidden
            ? "translateY(14px) scale(0.985)"
            : "translateY(0px) scale(1)",
          filter: isHidden ? "blur(9px)" : "blur(0px)",
        }}
      >
        {isCelebration ? (
          <div className="mt-3 sm:mt-4 countdown-digits font-extralight tracking-[0.03em] text-[var(--text-primary)] leading-none text-[clamp(2.9rem,9vw,6.25rem)] flex items-baseline justify-center">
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
          <div className="mt-3 sm:mt-4 countdown-digits font-extralight tracking-[0.025em] text-[var(--text-primary)] leading-none text-[clamp(2.15rem,7.2vw,5.15rem)] flex items-baseline justify-center">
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
      </div>

      {/* Staggered Layer 3: Minimal Unit Indicators (Third in Phase 4 cascade) */}
      <p
        className="relative mt-4 sm:mt-5 text-[10px] sm:text-[11px] font-normal uppercase tracking-[0.3em] text-[var(--text-muted)] will-change-[opacity,transform,filter]"
        style={{
          transitionProperty: "opacity, transform, filter",
          transitionDuration: isHidden ? "340ms" : "680ms",
          transitionDelay: isHidden ? "95ms" : "320ms",
          transitionTimingFunction: EASE_OUT_CINEMA,
          opacity: isHidden ? 0 : 1,
          transform: isHidden ? "translateY(8px)" : "translateY(0px)",
          filter: isHidden ? "blur(5px)" : "blur(0px)",
        }}
        aria-hidden="true"
      >
        {isCelebration
          ? "HOURS  ·  MINUTES  ·  SECONDS"
          : "DAYS  ·  HOURS  ·  MINUTES  ·  SECONDS"}
      </p>
    </div>
  );
}
