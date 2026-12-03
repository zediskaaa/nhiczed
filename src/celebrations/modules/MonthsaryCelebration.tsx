"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "@phosphor-icons/react";
import type { CelebrationExperienceProps } from "@/celebrations/types";
import { GuessResultBadge } from "@/components/celebration/GuessResultBadge";
import { MilestoneNumberReveal } from "@/components/celebration/MilestoneNumberReveal";
import { deriveCelebrationTheme } from "@/editions/theme-bridge";

export function MonthsaryCelebration({
  milestone,
  activeEdition,
  guessRecord = null,
  isConcludingGracefully,
  replayCount,
  onReplay,
  onClose,
}: CelebrationExperienceProps) {
  const theme = useMemo(
    () => deriveCelebrationTheme(activeEdition),
    [activeEdition]
  );

  const [stepStage, setStepStage] = useState(0);
  const [isButtonHovered, setIsButtonHovered] = useState(false);
  const [isCloseHovered, setIsCloseHovered] = useState(false);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setStepStage(4);
      return;
    }

    setStepStage(0);
    const t1 = setTimeout(() => setStepStage(1), 80); // Date overline
    const t2 = setTimeout(() => setStepStage(2), 920); // Happy Monthsary as numeral settles
    const t3 = setTimeout(() => setStepStage(3), 1240); // Relationship duration
    const t4 = setTimeout(() => setStepStage(4), 1560); // Celebrate Again button enters last

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [replayCount]);

  const currentNumber = milestone.ordinalCount ?? milestone.completedMonths;
  const previousNumber = milestone.previousOrdinalCount;
  const ordinalSuffix = milestone.ordinalSuffix ?? "th";

  return (
    <div
      key={replayCount}
      className="relative flex flex-col items-center text-center px-8 pt-12 pb-11 sm:px-10 sm:pt-14 sm:pb-12"
    >
      {/* Refined Material-Tinted Close Button */}
      <button
        type="button"
        onClick={onClose}
        onMouseEnter={() => setIsCloseHovered(true)}
        onMouseLeave={() => setIsCloseHovered(false)}
        aria-label="Close"
        className="absolute top-4 right-4 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full transition-all duration-300 cursor-pointer"
        style={{
          color: isCloseHovered ? theme.accentBrightHex : "var(--text-muted)",
          backgroundColor: isCloseHovered ? theme.closeHoverBg : "transparent",
          border: `1px solid ${isCloseHovered ? theme.borderColor : "transparent"}`,
        }}
      >
        <X
          size={17}
          weight="light"
          aria-hidden="true"
          className="transition-transform duration-300"
          style={{
            transform: isCloseHovered ? "rotate(90deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {/* Date Overline */}
      <p
        className="text-[11px] font-normal uppercase tracking-[0.34em] transition-all duration-700"
        style={{
          color: theme.overlineColor,
          opacity: stepStage >= 1 ? 0.92 : 0,
          transform: stepStage >= 1 ? "translateY(0)" : "translateY(6px)",
        }}
      >
        {milestone.formattedDateUpper}
      </p>

      {/* Primary Visual Centerpiece: Sculpted Glyph-Clipped Milestone Numeral */}
      {currentNumber !== null ? (
        <div className="mt-4">
          <MilestoneNumberReveal
            previousNumber={previousNumber}
            currentNumber={currentNumber}
            ordinalSuffix={ordinalSuffix}
            theme={theme}
            activeEdition={activeEdition}
            revealKey={replayCount}
          />
        </div>
      ) : null}

      {/* Minimal Heading */}
      <h2
        className="mt-2 text-[22px] sm:text-[26px] font-extralight tracking-[0.04em] text-[#F0F2F4] transition-all duration-700"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: stepStage >= 2 ? 1 : 0,
          transform: stepStage >= 2 ? "translateY(0)" : "translateY(8px)",
        }}
      >
        Happy Monthsary
      </h2>

      {/* Exact Dynamic Relationship Duration */}
      {milestone.durationDisplayLabel ? (
        <div
          className="mt-4 flex flex-col items-center transition-all duration-700"
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            opacity: stepStage >= 3 ? 1 : 0,
            transform: stepStage >= 3 ? "translateY(0)" : "translateY(8px)",
          }}
        >
          <span
            aria-hidden="true"
            className="w-11 h-px mb-3.5"
            style={{ background: theme.dividerGradient }}
          />
          <p className="text-[13px] font-light tracking-[0.18em] uppercase text-[#C6CDD2]">
            {isConcludingGracefully
              ? "Midnight Arrived"
              : milestone.durationDisplayLabel}
          </p>
        </div>
      ) : null}

      {/* Refined Secondary Guess Result Acknowledgment */}
      {!isConcludingGracefully ? (
        <GuessResultBadge
          guessRecord={guessRecord}
          activeEdition={activeEdition}
          theme={theme}
          isVisible={stepStage >= 3}
          revealKey={replayCount}
        />
      ) : null}

      {/* Material-Synchronized Celebrate Again CTA */}
      {!isConcludingGracefully ? (
        <div
          className="mt-9 transition-all duration-700"
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            opacity: stepStage >= 4 ? 1 : 0,
            transform: stepStage >= 4 ? "translateY(0)" : "translateY(10px)",
          }}
        >
          <button
            type="button"
            onClick={onReplay}
            onMouseEnter={() => setIsButtonHovered(true)}
            onMouseLeave={() => setIsButtonHovered(false)}
            className="inline-flex items-center justify-center min-w-[206px] h-[48px] px-8 rounded-full text-[14px] font-light tracking-[0.04em] text-[#F0F2F4] active:scale-[0.985] transition-all duration-400 cursor-pointer"
            style={{
              background: isButtonHovered ? theme.buttonHoverBg : theme.buttonBg,
              border: `1px solid ${isButtonHovered ? theme.buttonHoverBorder : theme.buttonBorder}`,
              boxShadow: isButtonHovered ? theme.buttonGlow : "none",
            }}
          >
            Celebrate Again
          </button>
        </div>
      ) : null}
    </div>
  );
}
