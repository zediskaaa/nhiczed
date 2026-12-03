"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import type { CelebrationExperienceProps } from "@/celebrations/types";

export function MonthsaryCelebration({
  milestone,
  isConcludingGracefully,
  replayCount,
  onReplay,
  onClose,
}: CelebrationExperienceProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
    const frame = requestAnimationFrame(() => {
      setRevealed(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [replayCount]);

  return (
    <div
      key={replayCount}
      className="relative flex flex-col items-center text-center px-7 py-10 sm:px-12 sm:py-12"
    >
      {/* Discreet Close Control */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
      >
        <X size={18} weight="light" aria-hidden="true" />
      </button>

      {/* Minimalist Intertwined Silver Contour */}
      <div
        className={`mb-7 transition-all duration-1000 ease-out ${
          revealed ? "opacity-100 scale-100" : "opacity-0 scale-95"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 160 110" className="w-28 h-20 overflow-visible">
          <defs>
            <linearGradient id="silverStrokeA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F0F2F4" />
              <stop offset="55%" stopColor="#8B969C" />
              <stop offset="100%" stopColor="#30383D" />
            </linearGradient>
            <linearGradient id="silverStrokeB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C6CDD2" />
              <stop offset="60%" stopColor="#8B969C" />
              <stop offset="100%" stopColor="#30383D" />
            </linearGradient>
          </defs>
          <ellipse
            cx="80"
            cy="55"
            rx="56"
            ry="32"
            transform="rotate(-32 80 55)"
            fill="none"
            stroke="url(#silverStrokeA)"
            strokeWidth="2.2"
          />
          <ellipse
            cx="80"
            cy="55"
            rx="56"
            ry="32"
            transform="rotate(32 80 55)"
            fill="none"
            stroke="url(#silverStrokeB)"
            strokeWidth="2.2"
          />
        </svg>
      </div>

      {/* Overline */}
      <p
        className={`text-[11px] uppercase tracking-[0.34em] text-[var(--text-muted)] transition-all duration-700 delay-100 ${
          revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        {milestone.ordinalLabel
          ? `${milestone.ordinalLabel} Monthsary`
          : `${milestone.monthName} ${milestone.day}`}
      </p>

      {/* Primary Minimalist Heading */}
      <h2
        className={`mt-3 text-3xl sm:text-4xl font-extralight tracking-[-0.01em] text-[var(--text-primary)] transition-all duration-700 delay-200 ${
          revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        Happy Monthsary
      </h2>

      {/* Concise Reflection */}
      <p
        className={`mt-4 text-sm sm:text-[15px] font-light leading-relaxed text-[var(--text-secondary)] max-w-sm transition-all duration-700 delay-300 ${
          revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        {isConcludingGracefully
          ? "Midnight has arrived — carrying this moment forward into the next month."
          : "Another month intertwined in quiet rhythm, presence, and time together."}
      </p>

      {/* Single Translucent Replay Action */}
      {!isConcludingGracefully ? (
        <div
          className={`mt-9 transition-all duration-700 delay-400 ${
            revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
          }`}
        >
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center min-w-[184px] h-[46px] px-7 rounded-full border border-[var(--border-glass)] hover:border-[var(--border-glass-hover)] bg-[var(--btn-glass-bg)] hover:bg-[var(--btn-glass-bg-hover)] text-sm font-light tracking-[0.03em] text-[var(--text-primary)] transition-all cursor-pointer"
          >
            Celebrate Again
          </button>
        </div>
      ) : null}
    </div>
  );
}
