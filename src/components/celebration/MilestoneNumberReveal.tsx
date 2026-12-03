"use client";

import { useEffect, useMemo, useState } from "react";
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

interface DigitSlot {
  index: number;
  prevChar: string;
  currChar: string;
  changed: boolean;
}

/**
 * Per-Digit Mechanical Odometer Milestone Reveal (`13th` -> `14th`, `20th` -> `21st`, `9th` -> `10th`).
 * Only digits (and ordinal suffixes) that actually change roll vertically; matching digits
 * remain completely stationary like a precision horological date wheel, with glyph-clipped
 * metallic sheen (`background-clip: text`) and zero suffix clipping.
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
    if (!canRoll) {
      setStage("sheen");
      cinematicAudio.playMilestoneRevealSignature(activeEdition);
      return;
    }

    setStage("previous");

    // Let the modal finish entering (~640ms) and pause clearly on the previous numeral (e.g. 13th)
    // before rolling only the changing digit(s) up into the new milestone (e.g. 3 -> 4).
    const rollTimer = setTimeout(() => {
      setStage("rolling");
      cinematicAudio.playMilestoneRevealSignature(activeEdition);
    }, 950);

    const sheenTimer = setTimeout(() => {
      setStage("sheen");
    }, 1720);

    return () => {
      clearTimeout(rollTimer);
      clearTimeout(sheenTimer);
    };
  }, [canRoll, activeEdition, revealKey]);

  const digitSlots = useMemo<DigitSlot[]>(() => {
    const currStr = String(currentNumber);
    const prevStr = canRoll && previousNumber !== null ? String(previousNumber) : currStr;
    const maxLen = Math.max(currStr.length, prevStr.length);
    const paddedCurr = currStr.padStart(maxLen, " ");
    const paddedPrev = prevStr.padStart(maxLen, " ");

    const slots: DigitSlot[] = [];
    for (let i = 0; i < maxLen; i++) {
      const p = paddedPrev[i] === " " ? "" : paddedPrev[i];
      const c = paddedCurr[i] === " " ? "" : paddedCurr[i];
      slots.push({
        index: i,
        prevChar: p,
        currChar: c,
        changed: canRoll && p !== c,
      });
    }
    return slots;
  }, [canRoll, previousNumber, currentNumber]);

  const suffixChanged = canRoll && previousSuffix !== ordinalSuffix;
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

  const sheenClass = stage === "sheen" ? "animate-glyph-sheen" : "";

  return (
    <div
      className="relative inline-flex items-center justify-center select-none py-1"
      aria-label={`${currentNumber}${ordinalSuffix}`}
    >
      {/* Vertical-only roll mask with locked geometry & zero subpixel shift */}
      <div
        className="relative inline-flex items-start justify-center overflow-hidden px-5 h-[1.12em] leading-[1.08] text-[clamp(4.5rem,14vw,6.6rem)] font-extralight tracking-[-0.03em] tabular-nums whitespace-nowrap"
        style={{ transform: "translateZ(0)" }}
      >
        {/* Per-Digit Mechanical Wheel Columns: Identical box metrics for static & rolling digits */}
        {digitSlots.map((slot) => {
          if (!slot.changed) {
            return (
              <span
                key={`static-${slot.index}`}
                className="relative inline-flex items-start justify-center h-[1.12em]"
                style={{ transform: "translateZ(0)" }}
              >
                <span className={`inline-block ${sheenClass}`} style={glyphStyle}>
                  {slot.currChar}
                </span>
              </span>
            );
          }

          return (
            <span
              key={`roll-${slot.index}`}
              className="relative inline-flex items-start justify-center h-[1.12em]"
              style={{ transform: "translateZ(0)" }}
            >
              {/* Invisible sizer locks exact tabular column width */}
              <span aria-hidden="true" className="invisible inline-block">
                {slot.currChar || slot.prevChar}
              </span>

              {/* Previous digit rolls smoothly upward and out */}
              {slot.prevChar ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-start justify-center transition-all duration-[760ms] will-change-transform"
                  style={{
                    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                    transform: hasRolled
                      ? "translate3d(0, -112%, 0)"
                      : "translate3d(0, 0%, 0)",
                    opacity: hasRolled ? 0 : 0.68,
                    color: theme.accentCoreHex,
                  }}
                >
                  {slot.prevChar}
                </span>
              ) : null}

              {/* New digit rolls smoothly up into place */}
              {slot.currChar ? (
                <span
                  className="absolute inset-0 flex items-start justify-center transition-all duration-[820ms] will-change-transform"
                  style={{
                    transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                    transform: hasRolled
                      ? "translate3d(0, 0%, 0)"
                      : "translate3d(0, 112%, 0)",
                    opacity: hasRolled ? 1 : 0,
                  }}
                >
                  <span className={`inline-block ${sheenClass}`} style={glyphStyle}>
                    {slot.currChar}
                  </span>
                </span>
              ) : null}
            </span>
          );
        })}

        {/* Ordinal Suffix ("st", "nd", "rd", "th"): stays stationary when unchanged */}
        {!suffixChanged ? (
          <span
            className={`inline-block text-[0.3em] leading-none font-light tracking-[0.03em] ml-[0.12em] mt-[0.42em] ${sheenClass}`}
            style={glyphStyle}
          >
            {ordinalSuffix}
          </span>
        ) : (
          <span className="relative inline-block text-[0.3em] leading-none font-light tracking-[0.03em] ml-[0.12em] mt-[0.42em] h-[1.3em]">
            <span aria-hidden="true" className="invisible inline-block">
              {ordinalSuffix}
            </span>
            {previousSuffix ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-start justify-center transition-all duration-[760ms]"
                style={{
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                  transform: hasRolled ? "translateY(-130%)" : "translateY(0%)",
                  opacity: hasRolled ? 0 : 0.68,
                  color: theme.accentCoreHex,
                }}
              >
                {previousSuffix}
              </span>
            ) : null}
            <span
              className="absolute inset-0 flex items-start justify-center transition-all duration-[820ms]"
              style={{
                transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                transform: hasRolled ? "translateY(0%)" : "translateY(130%)",
                opacity: hasRolled ? 1 : 0,
              }}
            >
              <span className={`inline-block ${sheenClass}`} style={glyphStyle}>
                {ordinalSuffix}
              </span>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
