"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cinematicAudio } from "@/lib/cinematic-audio";
import type {
  BrokenDownDuration,
  CountdownMode,
  MilestoneIdentity,
} from "@/lib/timepiece-engine";

interface CountdownReadoutProps {
  mode: CountdownMode;
  milestone: MilestoneIdentity;
  countdown: BrokenDownDuration;
  /** Exact completed calendar days together (enables subtle tap-to-peek in Normal Mode). */
  daysTogether?: number | null;
  /** Short uppercase start date label (e.g. "OCT 3, 2025") shown during Days Together peek. */
  sinceDateLabel?: string | null;
  /** Whisper-subtle watch-dial current edition signature shown strictly in Normal Mode (zero spoilers). */
  editionEngraving?: string | null;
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
const PEEK_AUTO_RETURN_MS = 3000;

export function CountdownReadout({
  mode,
  milestone,
  countdown,
  daysTogether = null,
  sinceDateLabel = null,
  editionEngraving = null,
  isHidden = false,
}: CountdownReadoutProps) {
  const isCelebration = mode === "celebration";
  const canPeekDays =
    !isCelebration &&
    !isHidden &&
    daysTogether !== null &&
    daysTogether > 0;

  const [isPeekingDays, setIsPeekingDays] = useState(false);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPeekTimer = useCallback(() => {
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  // Automatically dismiss Days Together peek when entering Celebration Day or hiding HUD
  useEffect(() => {
    if (!canPeekDays && isPeekingDays) {
      clearPeekTimer();
      setIsPeekingDays(false);
    }
  }, [canPeekDays, isPeekingDays, clearPeekTimer]);

  useEffect(() => () => clearPeekTimer(), [clearPeekTimer]);

  const handleTogglePeek = useCallback(() => {
    if (!canPeekDays) return;
    cinematicAudio.unlock();
    cinematicAudio.playSubtlePeekTick();
    clearPeekTimer();

    setIsPeekingDays((prev) => {
      const next = !prev;
      if (next) {
        peekTimerRef.current = setTimeout(() => {
          setIsPeekingDays(false);
          peekTimerRef.current = null;
        }, PEEK_AUTO_RETURN_MS);
      }
      return next;
    });
  }, [canPeekDays, clearPeekTimer]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!canPeekDays) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleTogglePeek();
      } else if (e.key === "Escape" && isPeekingDays) {
        e.preventDefault();
        clearPeekTimer();
        setIsPeekingDays(false);
      }
    },
    [canPeekDays, isPeekingDays, handleTogglePeek, clearPeekTimer]
  );

  const kindUpper = milestone.kind === "anniversary" ? "ANNIVERSARY" : "MONTHSARY";
  const milestoneTitle = milestone.ordinalLabel
    ? `${milestone.ordinalLabel.toUpperCase()} ${kindUpper}`
    : isCelebration
      ? `${kindUpper} DAY`
      : `NEXT ${kindUpper}`;
  const phaseCue = isCelebration ? "ENDS IN" : "IN";

  const srKind = milestone.kind === "anniversary" ? "Anniversary" : "Monthsary";
  const srTitle = milestone.ordinalLabel
    ? `${milestone.ordinalLabel} ${srKind}`
    : isCelebration
      ? `${srKind} Day`
      : `Next ${srKind}`;

  const formattedDaysTogether =
    daysTogether !== null ? daysTogether.toLocaleString("en-US") : "";
  const daysTogetherUnit = daysTogether === 1 ? "DAY TOGETHER" : "DAYS TOGETHER";

  const srSummary = isPeekingDays && daysTogether !== null
    ? `${formattedDaysTogether} ${daysTogetherUnit.toLowerCase()}${sinceDateLabel ? ` since ${sinceDateLabel}` : ""}. Tap to return to countdown.`
    : isCelebration
      ? `${srTitle} ends in ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds.`
      : `${srTitle} in ${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds.${canPeekDays ? " Tap to view days together." : ""}`;

  const interactiveProps = canPeekDays
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: handleTogglePeek,
        onKeyDown: handleKeyDown,
        title: isPeekingDays ? "Tap to return to countdown" : "Tap to see days together",
      }
    : {
        role: "timer" as const,
      };

  return (
    <div
      {...interactiveProps}
      aria-label={srSummary}
      aria-hidden={isHidden}
      aria-live={isPeekingDays ? "polite" : undefined}
      className={`relative flex flex-col items-center text-center select-none rounded-2xl px-4 py-2 outline-none ${
        canPeekDays ? "pointer-events-auto cursor-pointer group" : "pointer-events-none"
      }`}
    >
      {/* Subtle atmospheric contrast veil behind floating typography (dissolves out cleanly in cinematic state) */}
      <div
        className="pointer-events-none absolute -inset-x-16 -inset-y-11 rounded-full blur-2xl transition-opacity duration-500"
        style={{
          opacity: isHidden ? 0 : "var(--countdown-veil-opacity)",
          background: "var(--countdown-veil-bg)",
        }}
        aria-hidden="true"
      />

      {/* Staggered Layer 1: Crystal-Clear Milestone Heading or Days-Together Overline */}
      <p
        suppressHydrationWarning
        className="relative inline-flex flex-wrap items-center justify-center gap-x-[0.55em] text-[10.5px] sm:text-[13px] uppercase tracking-[0.24em] sm:tracking-[0.34em] text-[var(--text-secondary)] will-change-[opacity,transform,filter]"
        style={{
          transitionProperty: "opacity, transform, filter",
          transitionDuration: isHidden ? "360ms" : "680ms",
          transitionDelay: isHidden ? "0ms" : "80ms",
          transitionTimingFunction: EASE_OUT_CINEMA,
          opacity: isHidden ? 0 : 1,
          transform: isHidden ? "translateY(10px)" : "translateY(0px)",
          filter: isHidden ? "blur(6px)" : "blur(0px)",
          textShadow: "var(--countdown-label-shadow)",
        }}
      >
        {isPeekingDays ? (
          <>
            <span className="font-normal text-[var(--text-secondary)]">
              TOGETHER SINCE
            </span>
            {sinceDateLabel ? (
              <span className="font-medium text-[var(--text-primary)]">
                {sinceDateLabel}
              </span>
            ) : null}
          </>
        ) : (
          <>
            <span className="font-medium text-[var(--text-primary)]" suppressHydrationWarning>
              {milestoneTitle}
            </span>
            <span className="font-normal text-[var(--text-secondary)]" suppressHydrationWarning>
              {phaseCue}
            </span>
          </>
        )}
      </p>

      {/* Staggered Layer 2: Prominent Floating Countdown or Days-Together Numeral */}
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
        {isPeekingDays ? (
          <div
            key="peek-days"
            className="mt-2.5 sm:mt-4 countdown-digits font-extralight tracking-[0.04em] text-[var(--text-primary)] leading-none text-[clamp(2.8rem,min(10vw,14.5dvh),6.25rem)] flex items-baseline justify-center animate-digit-tick"
          >
            {formattedDaysTogether}
          </div>
        ) : isCelebration ? (
          <div
            key="celeb-clock"
            className="mt-2.5 sm:mt-4 countdown-digits font-extralight tracking-[0.03em] text-[var(--text-primary)] leading-none text-[clamp(2.35rem,min(9vw,13.5dvh),6.25rem)] flex items-baseline justify-center"
          >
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
          <div
            key="normal-clock"
            className="mt-2.5 sm:mt-4 countdown-digits font-extralight tracking-[0.025em] text-[var(--text-primary)] leading-none text-[clamp(1.9rem,min(7.2vw,11.5dvh),5.15rem)] flex items-baseline justify-center transition-opacity duration-300 group-hover:opacity-95"
          >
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

      {/* Staggered Layer 3: Minimal Unit Indicators */}
      <p
        className="relative mt-4 sm:mt-5 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.3em] text-[var(--text-secondary)] will-change-[opacity,transform,filter]"
        style={{
          transitionProperty: "opacity, transform, filter",
          transitionDuration: isHidden ? "340ms" : "680ms",
          transitionDelay: isHidden ? "95ms" : "320ms",
          transitionTimingFunction: EASE_OUT_CINEMA,
          opacity: isHidden ? 0 : 1,
          transform: isHidden ? "translateY(8px)" : "translateY(0px)",
          filter: isHidden ? "blur(5px)" : "blur(0px)",
          textShadow: "var(--countdown-label-shadow)",
        }}
        aria-hidden="true"
      >
        {isPeekingDays
          ? daysTogetherUnit
          : isCelebration
            ? "HOURS  ·  MINUTES  ·  SECONDS"
            : "DAYS  ·  HOURS  ·  MINUTES  ·  SECONDS"}
      </p>

      {/* Staggered Layer 4: Whisper-Subtle Watch-Dial Current Edition Engraving (Normal Mode only, zero spoilers) */}
      {!isCelebration && editionEngraving ? (
        <div
          className="relative mt-6 sm:mt-7 flex flex-col items-center gap-2.5 will-change-[opacity,transform,filter]"
          style={{
            transitionProperty: "opacity, transform, filter",
            transitionDuration: isHidden ? "320ms" : "740ms",
            transitionDelay: isHidden ? "120ms" : "420ms",
            transitionTimingFunction: EASE_OUT_CINEMA,
            opacity: isHidden ? 0 : 0.78,
            transform: isHidden ? "translateY(8px)" : "translateY(0px)",
            filter: isHidden ? "blur(5px)" : "blur(0px)",
          }}
        >
          <span
            aria-hidden="true"
            className="w-7 h-px bg-[var(--text-muted)]/35"
          />
          <p
            suppressHydrationWarning
            className="text-[9.5px] sm:text-[10px] font-light uppercase tracking-[0.28em] text-[var(--text-muted)]"
            style={{ textShadow: "var(--countdown-label-shadow)" }}
          >
            {editionEngraving}
          </p>
        </div>
      ) : null}
    </div>
  );
}
