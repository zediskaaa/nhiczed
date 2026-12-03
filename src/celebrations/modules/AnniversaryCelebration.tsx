"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import type { CelebrationExperienceProps } from "@/celebrations/types";

const MOMENTS = [
  "Every October returns us to where our story began — two paths woven into one continuous line.",
  "Twelve months of quiet devotion, shared seasons, and steady grace behind us.",
  "Still unfolding, still effortless, and built for all the years ahead.",
] as const;

export function AnniversaryCelebration({
  milestone,
  isConcludingGracefully,
  replayCount,
  onReplay,
  onClose,
}: CelebrationExperienceProps) {
  const [revealed, setRevealed] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    setRevealed(false);
    const frame = requestAnimationFrame(() => {
      setRevealed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [replayCount]);

  return (
    <div
      key={replayCount}
      className="relative flex flex-col items-center text-center px-7 py-10 sm:px-12 sm:py-13"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
      >
        <X size={18} weight="light" aria-hidden="true" />
      </button>

      {/* Luminous Dual-Harmonic Anniversary Emblem */}
      <div
        className={`mb-7 transition-all duration-1000 ease-out ${
          revealed ? "opacity-100 scale-100" : "opacity-0 scale-95"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 180 124" className="w-32 h-24 overflow-visible">
          <defs>
            <linearGradient id="annivSilver" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F0F2F4" />
              <stop offset="50%" stopColor="#C6CDD2" />
              <stop offset="100%" stopColor="#30383D" />
            </linearGradient>
          </defs>
          <ellipse
            cx="90"
            cy="62"
            rx="64"
            ry="36"
            transform="rotate(-34 90 62)"
            fill="none"
            stroke="url(#annivSilver)"
            strokeWidth="2.4"
          />
          <ellipse
            cx="90"
            cy="62"
            rx="64"
            ry="36"
            transform="rotate(34 90 62)"
            fill="none"
            stroke="url(#annivSilver)"
            strokeWidth="2.4"
          />
          <circle
            cx="90"
            cy="62"
            r="48"
            fill="none"
            stroke="#C6CDD2"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
        </svg>
      </div>

      <p
        className={`text-[11px] uppercase tracking-[0.34em] text-[var(--text-secondary)] transition-all duration-700 delay-100 ${
          revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        {milestone.ordinalLabel
          ? `October 3  ·  ${milestone.ordinalLabel} Anniversary`
          : "October 3  ·  Annual Anniversary"}
      </p>

      <h2
        className={`mt-3 text-3xl sm:text-[42px] font-extralight tracking-[-0.01em] text-[var(--text-primary)] leading-tight transition-all duration-700 delay-200 ${
          revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        Happy Anniversary
      </h2>

      <p
        key={step}
        className="mt-5 text-sm sm:text-[15px] font-light leading-relaxed text-[var(--text-secondary)] max-w-md min-h-[3.25rem] animate-scene-entrance"
      >
        {isConcludingGracefully
          ? "October 3 draws to a close — carrying another year forward together."
          : MOMENTS[step]}
      </p>

      {/* Minimalist Moment Selector */}
      {!isConcludingGracefully ? (
        <>
          <div
            className="mt-4 flex items-center justify-center"
            role="tablist"
            aria-label="Anniversary reflections"
          >
            {MOMENTS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={step === idx}
                aria-label={`Reflection ${idx + 1}`}
                onClick={() => setStep(idx)}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] cursor-pointer group"
              >
                <span
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    step === idx
                      ? "w-6 bg-[var(--text-primary)]"
                      : "w-1.5 bg-[var(--text-muted)]/40 group-hover:bg-[var(--text-secondary)]/70"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center justify-center min-w-[184px] h-[46px] px-7 rounded-full border border-[var(--border-glass)] hover:border-[var(--border-glass-hover)] bg-[var(--btn-glass-bg)] hover:bg-[var(--btn-glass-bg-hover)] text-sm font-light tracking-[0.03em] text-[var(--text-primary)] transition-all cursor-pointer"
            >
              Celebrate Again
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
