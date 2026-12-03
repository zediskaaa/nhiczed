"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MaterialSwatchOrb } from "@/components/guess/MaterialSwatchOrb";
import { GUESS_COLOR_CONFIG } from "@/guess/config";
import type { GuessColorConfig, GuessSwatchOption } from "@/guess/types";
import { cinematicAudio } from "@/lib/cinematic-audio";

interface GuessColorOverlayProps {
  isOpen: boolean;
  theme?: "dark" | "light";
  /** Optional minimal ceremonial date label (e.g. "DECEMBER 3, 2026"). */
  milestoneDateLabel?: string;
  options: GuessSwatchOption[];
  config?: GuessColorConfig;
  /** Called right after visual confirmation completes & overlay finishes dissolving. */
  onConfirmGuess: (selectedOptionId: string) => void;
  /** Called when the user discreetly skips guessing and goes straight into evolution. */
  onSkipGuess: () => void;
  /** Called on Escape or backdrop click to return to main view without spoiling the surprise. */
  onDismiss: () => void;
}

const EXIT_TRANSITION_MS = 400;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(198, 205, 210, ${alpha})`;
  const n = Number.parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Minimalist Luxury "Guess the Color" Preview Stage
 * ----------------------------------------------------------------------------
 * Neutral obsidian-titanium translucent stage that conceals the upcoming edition
 * completely while presenting six luxury metallic sample swatches for selection.
 */
export function GuessColorOverlay({
  isOpen,
  theme = "dark",
  options,
  config = GUESS_COLOR_CONFIG,
  onConfirmGuess,
  onSkipGuess,
  onDismiss,
}: GuessColorOverlayProps) {
  const isLight = theme === "light";
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isPresented, setIsPresented] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Smooth mount / entrance / exit lifecycle
  useEffect(() => {
    if (isOpen) {
      setSelectedId(null);
      setHoveredId(null);
      setIsConfirming(false);
      setShouldRender(true);
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsPresented(true);
        });
      });
      return () => cancelAnimationFrame(frame);
    }

    setIsPresented(false);
    const exitTimer = setTimeout(() => {
      setShouldRender(false);
    }, EXIT_TRANSITION_MS);
    return () => clearTimeout(exitTimer);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) {
        clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  // Keyboard Escape handler while active & unlocked
  useEffect(() => {
    if (!isOpen || isConfirming) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isConfirming, onDismiss]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.optionId === selectedId) ?? null,
    [options, selectedId]
  );

  const focusedPreviewOption = useMemo(() => {
    if (hoveredId) {
      const h = options.find((opt) => opt.optionId === hoveredId);
      if (h) return h;
    }
    return selectedOption;
  }, [hoveredId, options, selectedOption]);

  const handleSelectSwatch = useCallback(
    (optionId: string, index: number) => {
      if (isConfirming) return;
      cinematicAudio.unlock();
      cinematicAudio.playSwatchSelect(index);
      setSelectedId(optionId);
    },
    [isConfirming]
  );

  const handleSwatchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (isConfirming || options.length === 0) return;
      const cols = 3;
      let nextIndex = index;

      if (e.key === "ArrowRight") {
        nextIndex = (index + 1) % options.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (index - 1 + options.length) % options.length;
      } else if (e.key === "ArrowDown") {
        nextIndex = (index + cols) % options.length;
      } else if (e.key === "ArrowUp") {
        nextIndex = (index - cols + options.length) % options.length;
      } else {
        return;
      }

      e.preventDefault();
      const target = options[nextIndex];
      if (target) {
        handleSelectSwatch(target.optionId, nextIndex);
        swatchRefs.current[nextIndex]?.focus();
      }
    },
    [isConfirming, options, handleSelectSwatch]
  );

  const handleConfirm = useCallback(() => {
    if (!selectedId || isConfirming) return;
    cinematicAudio.unlock();
    cinematicAudio.playGuessConfirm();
    setIsConfirming(true);

    // Brief tactile confirmation pulse on the chosen swatch, then dissolve straight into evolution
    confirmTimerRef.current = setTimeout(() => {
      setIsPresented(false);
      confirmTimerRef.current = setTimeout(() => {
        onConfirmGuess(selectedId);
      }, 280);
    }, 260);
  }, [selectedId, isConfirming, onConfirmGuess]);

  const handleSkip = useCallback(() => {
    if (isConfirming) return;
    cinematicAudio.unlock();
    cinematicAudio.playGuessConfirm();
    setIsConfirming(true);
    setIsPresented(false);

    confirmTimerRef.current = setTimeout(() => {
      onSkipGuess();
    }, 260);
  }, [isConfirming, onSkipGuess]);

  if (!shouldRender) return null;

  const canConfirm = Boolean(selectedOption) && !isConfirming;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5 sm:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guess-color-heading"
      aria-describedby="guess-color-instruction"
    >
      {/* Subtle neutral studio veil keeping the previous-material 3D sculpture softly visible behind */}
      <div
        onClick={() => {
          if (!isConfirming) onDismiss();
        }}
        aria-hidden="true"
        className="fixed inset-0 transition-all duration-[420ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          backgroundColor: isPresented
            ? isLight
              ? "rgba(235, 231, 224, 0.62)"
              : "rgba(6, 8, 10, 0.54)"
            : isLight
              ? "rgba(235, 231, 224, 0)"
              : "rgba(6, 8, 10, 0)",
          backdropFilter: isPresented ? "blur(10px)" : "blur(0px)",
          WebkitBackdropFilter: isPresented ? "blur(10px)" : "blur(0px)",
        }}
      />

      {/* Compact Neutral Translucent Card (Zero Upcoming Color Leakage) */}
      <div
        className="relative z-10 w-full max-w-[404px] my-auto rounded-[28px] overflow-hidden outline-none transition-all duration-[460ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          background: isLight
            ? "linear-gradient(168deg, rgba(255, 254, 251, 0.92) 0%, rgba(244, 241, 235, 0.96) 100%)"
            : "linear-gradient(168deg, rgba(20, 24, 29, 0.88) 0%, rgba(11, 14, 17, 0.94) 100%)",
          border: isLight
            ? "1px solid rgba(20, 23, 28, 0.12)"
            : "1px solid rgba(198, 205, 210, 0.14)",
          boxShadow: isLight
            ? "0 30px 72px rgba(20, 23, 28, 0.14), 0 0 0 1px rgba(255, 255, 255, 0.85) inset"
            : "0 34px 90px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.03) inset",
          backdropFilter: "blur(24px) saturate(118%)",
          WebkitBackdropFilter: "blur(24px) saturate(118%)",
          opacity: isPresented ? 1 : 0,
          transform: isPresented
            ? "translateY(0px) scale(1)"
            : "translateY(14px) scale(0.985)",
          filter: isPresented ? "blur(0px)" : "blur(6px)",
        }}
      >
        {/* Subtle neutral top hairline glass glint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background: isLight
              ? "linear-gradient(90deg, transparent 10%, rgba(255, 255, 255, 0.95) 50%, transparent 90%)"
              : "linear-gradient(90deg, transparent 10%, rgba(240, 242, 244, 0.26) 50%, transparent 90%)",
          }}
        />

        <div className="relative flex flex-col items-center text-center px-7 pt-10 pb-8 sm:px-10 sm:pt-11 sm:pb-9">
          {/* Minimal Heading */}
          <h2
            id="guess-color-heading"
            className="text-[24px] sm:text-[26px] font-extralight tracking-[0.03em]"
            style={{ color: isLight ? "#14171C" : "#F0F2F4" }}
          >
            {config.copy.heading}
          </h2>

          {/* Minimal Instruction */}
          <p
            id="guess-color-instruction"
            className="mt-2 text-[13px] font-light tracking-[0.06em]"
            style={{ color: isLight ? "#5F6875" : "#8B969C" }}
          >
            {config.copy.instruction}
          </p>

          {/* 6 Circular Luxury Metallic Material Swatches (Equal Visual Treatment) */}
          <div
            role="radiogroup"
            aria-labelledby="guess-color-instruction"
            className="mt-9 grid grid-cols-3 gap-x-7 gap-y-6 sm:gap-x-9 sm:gap-y-7 place-items-center"
          >
            {options.map((option, idx) => {
              const isSelected = selectedId === option.optionId;
              const isHovered = hoveredId === option.optionId;
              const isConfirmedSwatch = isConfirming && isSelected;

              return (
                <button
                  key={option.optionId}
                  ref={(el) => {
                    swatchRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={option.accessibleName}
                  disabled={isConfirming}
                  tabIndex={
                    selectedId === null
                      ? idx === 0
                        ? 0
                        : -1
                      : isSelected
                        ? 0
                        : -1
                  }
                  onClick={() => handleSelectSwatch(option.optionId, idx)}
                  onKeyDown={(e) => handleSwatchKeyDown(e, idx)}
                  onMouseEnter={() => setHoveredId(option.optionId)}
                  onMouseLeave={() =>
                    setHoveredId((prev) =>
                      prev === option.optionId ? null : prev
                    )
                  }
                  onFocus={() => setHoveredId(option.optionId)}
                  onBlur={() =>
                    setHoveredId((prev) =>
                      prev === option.optionId ? null : prev
                    )
                  }
                  className={`group relative inline-flex items-center justify-center rounded-full p-[6px] outline-none transition-all duration-300 cursor-pointer disabled:cursor-default focus-visible:ring-2 focus-visible:ring-offset-4 ${
                    isLight
                      ? "focus-visible:ring-[#1F2630]/75 focus-visible:ring-offset-[#F4F1EB]"
                      : "focus-visible:ring-[#E3EAF0]/75 focus-visible:ring-offset-[#0D1014]"
                  }`}
                  style={{
                    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                    transform: isConfirmedSwatch
                      ? "scale(1.11)"
                      : isSelected
                        ? "scale(1.07)"
                        : isHovered
                          ? "scale(1.05)"
                          : "scale(1)",
                    opacity:
                      isConfirming && !isSelected
                        ? 0.42
                        : selectedId && !isSelected
                          ? 0.88
                          : 1,
                  }}
                >
                  {/* Precision Selection Bezel Ring (restrained, zero checkmarks) */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
                    style={{
                      border: isSelected
                        ? isLight
                          ? `1.5px solid ${hexToRgba(option.primaryHex, 0.85)}`
                          : `1px solid ${hexToRgba(option.sheenHex, 0.68)}`
                        : isHovered
                          ? isLight
                            ? "1px solid rgba(20, 23, 28, 0.28)"
                            : "1px solid rgba(240, 242, 244, 0.22)"
                          : "1px solid transparent",
                      boxShadow: isSelected
                        ? `0 0 18px ${hexToRgba(option.edgeHex, isConfirmedSwatch ? 0.34 : 0.22)}`
                        : "none",
                      transform: isSelected ? "scale(1)" : "scale(0.94)",
                      opacity: isSelected ? 1 : isHovered ? 0.75 : 0,
                    }}
                  />

                  <MaterialSwatchOrb
                    option={option}
                    size={58}
                    isHovered={isHovered}
                    isSelected={isSelected}
                    isConfirmedPulse={isConfirmedSwatch}
                  />
                </button>
              );
            })}
          </div>

          {/* Whisper-quiet single-line preview label (reserved height, zero clutter around orbs) */}
          <p
            aria-live="polite"
            className="mt-5 h-4 text-[11px] font-light uppercase tracking-[0.26em] transition-opacity duration-300"
            style={{
              color: isLight ? "#4E5763" : "#A4B0B8",
              opacity: focusedPreviewOption ? 0.92 : 0,
            }}
          >
            {focusedPreviewOption ? focusedPreviewOption.shortLabel : "\u00A0"}
          </p>

          {/* Refined Confirmation CTA */}
          <div className="mt-6 w-full flex flex-col items-center">
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className="inline-flex items-center justify-center min-w-[208px] h-[48px] px-8 rounded-full text-[14px] font-light tracking-[0.04em] transition-all duration-350 active:scale-[0.985] disabled:cursor-not-allowed cursor-pointer"
              style={{
                background: canConfirm
                  ? selectedOption
                    ? isLight
                      ? `linear-gradient(135deg, ${hexToRgba(selectedOption.primaryHex, 0.22)} 0%, rgba(255, 255, 255, 0.85) 100%)`
                      : `linear-gradient(135deg, ${hexToRgba(selectedOption.primaryHex, 0.24)} 0%, rgba(255, 255, 255, 0.08) 100%)`
                    : isLight
                      ? "rgba(255, 255, 255, 0.85)"
                      : "rgba(255, 255, 255, 0.08)"
                  : isLight
                    ? "rgba(20, 23, 28, 0.05)"
                    : "rgba(255, 255, 255, 0.03)",
                border: `1px solid ${
                  canConfirm && selectedOption
                    ? isLight
                      ? hexToRgba(selectedOption.primaryHex, 0.52)
                      : hexToRgba(selectedOption.sheenHex, 0.42)
                    : isLight
                      ? "rgba(20, 23, 28, 0.14)"
                      : "rgba(198, 205, 210, 0.14)"
                }`,
                color: canConfirm
                  ? isLight
                    ? "#14171C"
                    : "#F0F2F4"
                  : isLight
                    ? "rgba(95, 104, 117, 0.56)"
                    : "rgba(139, 150, 156, 0.56)",
                boxShadow:
                  canConfirm && selectedOption
                    ? isLight
                      ? `0 10px 24px rgba(20, 23, 28, 0.10), 0 0 18px ${hexToRgba(selectedOption.edgeHex, 0.14)}`
                      : `0 10px 28px rgba(0, 0, 0, 0.42), 0 0 20px ${hexToRgba(selectedOption.edgeHex, 0.16)}`
                    : "none",
              }}
            >
              {config.copy.confirmLabel}
            </button>

            {/* Discreet Skip Option (44px accessible touch target) */}
            <button
              type="button"
              disabled={isConfirming}
              onClick={handleSkip}
              className={`mt-2 inline-flex items-center justify-center min-h-[44px] px-5 text-[12px] font-light tracking-[0.06em] transition-colors duration-300 cursor-pointer disabled:opacity-40 ${
                isLight
                  ? "text-[#5F6875]/82 hover:text-[#14171C]"
                  : "text-[#8B969C]/78 hover:text-[#D4DCE2]"
              }`}
            >
              {config.copy.skipLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
