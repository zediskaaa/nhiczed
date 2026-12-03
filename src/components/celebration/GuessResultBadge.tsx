"use client";

import { useEffect, useMemo, useRef } from "react";
import { MaterialSwatchOrb } from "@/components/guess/MaterialSwatchOrb";
import type { DerivedCelebrationTheme } from "@/editions/theme-bridge";
import type { SculptureEdition } from "@/editions/types";
import { GUESS_COLOR_CONFIG } from "@/guess/config";
import {
  editionToSwatchOption,
  resolveSwatchOptionById,
} from "@/guess/options-generator";
import type { PersistedMilestoneGuessRecord } from "@/guess/types";
import { cinematicAudio } from "@/lib/cinematic-audio";

interface GuessResultBadgeProps {
  guessRecord: PersistedMilestoneGuessRecord | null;
  activeEdition: SculptureEdition;
  theme: DerivedCelebrationTheme;
  /** Controlled by parent modal stage so result appears smoothly after the milestone numeral settles. */
  isVisible: boolean;
  /** Replay counter ensures the tonal cue plays cleanly per reveal without double-firing. */
  revealKey: number;
}

/**
 * Refined Secondary Guess Result Acknowledgment inside the Celebration Modal
 * ----------------------------------------------------------------------------
 * Keeps the milestone number (e.g. "14th") as the undisputed centerpiece while
 * gently acknowledging the visitor's color prediction:
 *  - Correct: "Perfect Guess." with a glyph-clipped material-colored light sweep & consonant tone.
 *  - Incorrect: "Not this time." alongside two small metallic sample swatches (guessed vs actual)
 *    with a warm, dignified neutral tone (zero red error states, icons, or scores).
 *  - Skipped: renders nothing.
 */
export function GuessResultBadge({
  guessRecord,
  activeEdition,
  theme,
  isVisible,
  revealKey,
}: GuessResultBadgeProps) {
  const lastPlayedKeyRef = useRef<string | null>(null);

  const selectedSwatch = useMemo(
    () => resolveSwatchOptionById(guessRecord?.selectedOptionId),
    [guessRecord?.selectedOptionId]
  );

  const actualSwatch = useMemo(
    () =>
      resolveSwatchOptionById(guessRecord?.actualOptionId) ??
      editionToSwatchOption(activeEdition),
    [guessRecord?.actualOptionId, activeEdition]
  );

  useEffect(() => {
    if (
      !isVisible ||
      !guessRecord ||
      guessRecord.status !== "guessed" ||
      guessRecord.isCorrect === null
    ) {
      return;
    }

    const cueKey = `${guessRecord.milestoneKey}:${revealKey}:${guessRecord.isCorrect}`;
    if (lastPlayedKeyRef.current === cueKey) return;
    lastPlayedKeyRef.current = cueKey;

    cinematicAudio.playGuessResultCue(activeEdition, guessRecord.isCorrect);
  }, [isVisible, guessRecord, activeEdition, revealKey]);

  if (
    !guessRecord ||
    guessRecord.status !== "guessed" ||
    guessRecord.isCorrect === null
  ) {
    return null;
  }

  const isCorrect = guessRecord.isCorrect;

  if (isCorrect) {
    const sheenGradient = `linear-gradient(112deg, transparent 0%, transparent 36%, rgba(255, 255, 255, 0.96) 50%, transparent 64%, transparent 100%), ${theme.numeralGradientCss}`;

    return (
      <div
        className="mt-5 flex items-center justify-center gap-2.5 transition-all duration-700"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? "translateY(0px)" : "translateY(7px)",
        }}
      >
        <MaterialSwatchOrb option={actualSwatch} size={18} isSelected />
        <p
          className={`text-[12px] font-normal tracking-[0.16em] uppercase ${
            isVisible ? "animate-glyph-sheen" : ""
          }`}
          style={{
            backgroundImage: sheenGradient,
            backgroundSize: "260% 100%, 100% 100%",
            backgroundRepeat: "no-repeat",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {GUESS_COLOR_CONFIG.copy.correctAck}
        </p>
      </div>
    );
  }

  return (
    <div
      className="mt-5 flex items-center justify-center gap-3 transition-all duration-700"
      style={{
        transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0px)" : "translateY(7px)",
      }}
    >
      <p
        className="text-[12px] font-light tracking-[0.12em]"
        style={{ color: theme.mutedColor }}
      >
        {GUESS_COLOR_CONFIG.copy.incorrectAck}
      </p>

      {selectedSwatch ? (
        <div
          className="inline-flex items-center gap-1.5"
          aria-label={`Your guess: ${selectedSwatch.shortLabel}. Revealed material: ${actualSwatch.shortLabel}.`}
        >
          <span
            title={`Your guess: ${selectedSwatch.shortLabel}`}
            className="inline-flex items-center opacity-80"
          >
            <MaterialSwatchOrb option={selectedSwatch} size={18} />
          </span>
          <span
            aria-hidden="true"
            className="w-2.5 h-px opacity-50"
            style={{ backgroundColor: theme.mutedColor }}
          />
          <span
            title={`Revealed: ${actualSwatch.shortLabel}`}
            className="inline-flex items-center"
          >
            <MaterialSwatchOrb option={actualSwatch} size={18} isSelected />
          </span>
        </div>
      ) : null}
    </div>
  );
}
