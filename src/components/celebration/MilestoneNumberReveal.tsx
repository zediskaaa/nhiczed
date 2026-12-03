"use client";

import { useEffect, useState } from "react";
import type { DerivedCelebrationTheme } from "@/editions/theme-bridge";

interface MilestoneNumberRevealProps {
  previousNumber: number | null;
  currentNumber: number;
  ordinalSuffix: string;
  theme: DerivedCelebrationTheme;
  revealKey: number;
}

/**
 * Choreographed Milestone Number Reveal (`13` -> `14` + `th`, or `1` -> `2` + `nd`).
 * Displays the preceding milestone count briefly, smoothly rolls into the current
 * milestone count with masked precision, and finishes with a metallic specular sweep.
 */
export function MilestoneNumberReveal({
  previousNumber,
  currentNumber,
  ordinalSuffix,
  theme,
  revealKey,
}: MilestoneNumberRevealProps) {
  const [stage, setStage] = useState<"previous" | "rolled" | "swept">(
    previousNumber !== null && previousNumber !== currentNumber
      ? "previous"
      : "rolled"
  );

  useEffect(() => {
    const canRoll = previousNumber !== null && previousNumber !== currentNumber;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!canRoll || prefersReduced) {
      setStage("swept");
      return;
    }

    setStage("previous");
    const rollTimer = setTimeout(() => {
      setStage("rolled");
    }, 620);

    const sweepTimer = setTimeout(() => {
      setStage("swept");
    }, 1280);

    return () => {
      clearTimeout(rollTimer);
      clearTimeout(sweepTimer);
    };
  }, [previousNumber, currentNumber, revealKey]);

  const hasRolled = stage === "rolled" || stage === "swept";

  return (
    <div
      className="relative inline-flex items-start justify-center select-none my-1"
      aria-label={`${currentNumber}${ordinalSuffix}`}
    >
      {/* Masked Vertical Rolling Numeral Track (Previous -> Current) */}
      <div className="relative overflow-hidden h-[1.06em] leading-[1.06] text-[clamp(4.4rem,13.5vw,6.4rem)] font-extralight tracking-[-0.03em] tabular-nums">
        {/* Previous number exits upward smoothly */}
        {previousNumber !== null && previousNumber !== currentNumber ? (
          <span
            aria-hidden="true"
            className="block transition-all duration-[820ms]"
            style={{
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              transform: hasRolled ? "translateY(-112%)" : "translateY(0%)",
              opacity: hasRolled ? 0 : 0.62,
              filter: hasRolled ? "blur(3px)" : "blur(0px)",
              color: theme.accentCoreHex,
            }}
          >
            {previousNumber}
          </span>
        ) : null}

        {/* Current Monumental Sculpted Metallic Numeral */}
        <span
          className={`block transition-all duration-[880ms] ${
            previousNumber !== null && previousNumber !== currentNumber
              ? "absolute inset-x-0 top-0"
              : "relative"
          }`}
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            transform: hasRolled ? "translateY(0%)" : "translateY(112%)",
            opacity: hasRolled ? 1 : 0,
            filter: hasRolled
              ? `drop-shadow(0 12px 28px rgba(0, 0, 0, 0.55))`
              : "blur(4px)",
            backgroundImage: theme.numeralGradientCss,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {currentNumber}
        </span>

        {/* Synchronized Specular Highlight Sweep across the final numeral */}
        {stage === "swept" ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 animate-metallic-sweep"
            style={{
              background: `linear-gradient(108deg, transparent 22%, ${theme.numeralSweepColor} 50%, transparent 78%)`,
              mixBlendMode: "overlay",
            }}
          />
        ) : null}
      </div>

      {/* Sculpted Superscript Ordinal Suffix (`th`, `nd`, `st`, `rd`) */}
      <span
        aria-hidden="true"
        className="mt-[0.38em] ml-1 text-[clamp(1.2rem,3.2vw,1.75rem)] font-light tracking-[0.02em] transition-all duration-700"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: hasRolled ? 1 : 0,
          transform: hasRolled ? "translateY(0)" : "translateY(10px)",
          backgroundImage: theme.numeralGradientCss,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {ordinalSuffix}
      </span>
    </div>
  );
}
