"use client";

import { useEffect, useState } from "react";
import type { DerivedCelebrationTheme } from "@/editions/theme-bridge";
import type { SculptureEdition } from "@/editions/types";
import { cinematicAudio } from "@/lib/cinematic-audio";
import { getOrdinalSuffix } from "@/lib/timepiece-engine";

interface MilestoneNumberRevealProps {
  previousNumber: number | null;
  currentNumber: number;
  ordinalSuffix: string;
  theme: DerivedCelebrationTheme;
  activeEdition: SculptureEdition;
  revealKey: number;
}

/**
 * Glyph-Clipped Metallic Milestone Number Reveal (`13th` -> `14th`, `1st` -> `2nd`, `21st` -> `22nd`).
 * Uses an invisible full-width sizer with generous horizontal breathing room so neither digits
 * nor dynamic ordinal suffixes (`st`, `nd`, `rd`, `th`) are ever clipped by the vertical roll mask,
 * and strictly clips the moving metallic highlight to the exact text glyphs via `background-clip: text`.
 */
export function MilestoneNumberReveal({
  previousNumber,
  currentNumber,
  ordinalSuffix,
  theme,
  activeEdition,
  revealKey,
}: MilestoneNumberRevealProps) {
  const canRoll = previousNumber !== null && previousNumber !== currentNumber;
  const previousSuffix =
    previousNumber !== null && previousNumber > 0
      ? getOrdinalSuffix(previousNumber)
      : "";

  const [stage, setStage] = useState<"previous" | "rolling" | "sheen">(
    canRoll ? "previous" : "rolling"
  );

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!canRoll || prefersReduced) {
      setStage("sheen");
      cinematicAudio.playMilestoneRevealSignature(activeEdition);
      return;
    }

    setStage("previous");

    const rollTimer = setTimeout(() => {
      setStage("rolling");
      cinematicAudio.playMilestoneRevealSignature(activeEdition);
    }, 520);

    const sheenTimer = setTimeout(() => {
      setStage("sheen");
    }, 1080);

    return () => {
      clearTimeout(rollTimer);
      clearTimeout(sheenTimer);
    };
  }, [canRoll, activeEdition, revealKey]);

  const hasRolled = stage === "rolling" || stage === "sheen";

  const glyphBackgroundImage = `linear-gradient(112deg, transparent 0%, transparent 38%, rgba(255, 255, 255, 0.92) 49%, rgba(255, 255, 255, 0.98) 51%, transparent 62%, transparent 100%), ${theme.numeralGradientCss}`;

  const glyphStyle: React.CSSProperties = {
    backgroundImage: glyphBackgroundImage,
    backgroundSize: "260% 100%, 100% 100%",
    backgroundRepeat: "no-repeat",
    backgroundPosition: stage === "sheen" ? undefined : "145% 0%, 0% 0%",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
  };

  return (
    <div
      className="relative inline-flex items-center justify-center select-none py-1"
      aria-label={`${currentNumber}${ordinalSuffix}`}
    >
      {/* Vertical-only roll mask sized generously to fit the complete number + suffix with zero clipping */}
      <div className="relative overflow-hidden px-5 h-[1.12em] leading-[1.08] text-[clamp(4.5rem,14vw,6.6rem)] font-extralight tracking-[-0.03em] tabular-nums">
        {/* Invisible sizer guarantees full horizontal width for both digits and 2-letter suffix (`th`, `nd`, `st`, `rd`) */}
        <span
          aria-hidden="true"
          className="invisible inline-flex items-start whitespace-nowrap"
        >
          <span>{currentNumber}</span>
          <span className="text-[0.3em] leading-none font-light tracking-[0.03em] ml-[0.12em] mt-[0.42em]">
            {ordinalSuffix}
          </span>
        </span>

        {/* Previous Milestone Number + Previous Ordinal Suffix exits smoothly upward */}
        {canRoll ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-start justify-center whitespace-nowrap transition-all duration-[760ms]"
            style={{
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              transform: hasRolled ? "translateY(-112%)" : "translateY(0%)",
              opacity: hasRolled ? 0 : 0.56,
              color: theme.accentCoreHex,
            }}
          >
            <span>{previousNumber}</span>
            {previousSuffix ? (
              <span className="text-[0.3em] leading-none font-light tracking-[0.03em] ml-[0.12em] mt-[0.42em]">
                {previousSuffix}
              </span>
            ) : null}
          </span>
        ) : null}

        {/* Current Sculpted Metallic Number + Dynamic Ordinal Suffix (`st`, `nd`, `rd`, `th`) */}
        <span
          className="absolute inset-0 flex items-start justify-center whitespace-nowrap transition-all duration-[820ms]"
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            transform: hasRolled ? "translateY(0%)" : "translateY(112%)",
            opacity: hasRolled ? 1 : 0,
          }}
        >
          <span
            className={`inline-flex items-start whitespace-nowrap ${
              stage === "sheen" ? "animate-glyph-sheen" : ""
            }`}
            style={glyphStyle}
          >
            <span>{currentNumber}</span>
            <span className="text-[0.3em] leading-none font-light tracking-[0.03em] ml-[0.12em] mt-[0.42em]">
              {ordinalSuffix}
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}
