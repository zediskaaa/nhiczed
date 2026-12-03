"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "@phosphor-icons/react";
import type { CelebrationExperienceProps } from "@/celebrations/types";
import { MilestoneNumberReveal } from "@/components/celebration/MilestoneNumberReveal";
import { MiniatureSculpture } from "@/components/celebration/MiniatureSculpture";
import { deriveCelebrationTheme } from "@/editions/theme-bridge";

export function MonthsaryCelebration({
  milestone,
  activeEdition,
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

  // Sequenced choreography synced to the 13 -> 14 number transition
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setStepStage(4);
      return;
    }

    setStepStage(0);
    const t1 = setTimeout(() => setStepStage(1), 120); // Miniature sculpture + date
    const t2 = setTimeout(() => setStepStage(2), 1120); // Heading arrives as number finishes rolling
    const t3 = setTimeout(() => setStepStage(3), 1480); // Relationship duration arrives
    const t4 = setTimeout(() => setStepStage(4), 1820); // Celebrate Again button enters last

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
      className="relative flex flex-col items-center text-center px-8 pt-10 pb-11 sm:px-11 sm:pt-11 sm:pb-12"
    >
      {/* Refined Material-Tinted Close Control */}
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

      {/* Live Animated Miniature Representation of the Active Evolved 3D Sculpture */}
      <div
        className="transition-all duration-[900ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: stepStage >= 1 ? 1 : 0,
          transform: stepStage >= 1 ? "translateY(0)" : "translateY(10px)",
        }}
      >
        <MiniatureSculpture edition={activeEdition} />
      </div>

      {/* Celebration Date Overline */}
      <p
        className="mt-2 text-[11px] font-normal uppercase tracking-[0.34em] transition-all duration-700"
        style={{
          color: theme.overlineColor,
          opacity: stepStage >= 1 ? 0.92 : 0,
          transform: stepStage >= 1 ? "translateY(0)" : "translateY(6px)",
        }}
      >
        {milestone.formattedDateUpper}
      </p>

      {/* Primary Centerpiece: Sculpted Metallic Milestone Number (13 -> 14th) */}
      {currentNumber !== null ? (
        <div className="mt-2">
          <MilestoneNumberReveal
            previousNumber={previousNumber}
            currentNumber={currentNumber}
            ordinalSuffix={ordinalSuffix}
            theme={theme}
            revealKey={replayCount}
          />
        </div>
      ) : null}

      {/* Minimal Heading */}
      <h2
        className="mt-1 text-[22px] sm:text-[26px] font-extralight tracking-[0.04em] text-[#F0F2F4] transition-all duration-700"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: stepStage >= 2 ? 1 : 0,
          transform: stepStage >= 2 ? "translateY(0)" : "translateY(8px)",
        }}
      >
        Happy Monthsary
      </h2>

      {/* Subtle Edition Divider & Exact Dynamic Relationship Duration */}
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
            className="w-12 h-px mb-3.5"
            style={{ background: theme.dividerGradient }}
          />
          <p className="text-[13px] sm:text-[14px] font-light tracking-[0.18em] uppercase text-[#C6CDD2]">
            {isConcludingGracefully
              ? "Midnight Arrived"
              : milestone.durationDisplayLabel}
          </p>
        </div>
      ) : null}

      {/* Material-Synchronized Celebrate Again CTA (Enters Last) */}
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
