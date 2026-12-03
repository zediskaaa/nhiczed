"use client";

import { forwardRef, useCallback, useRef } from "react";

interface CelebrateCrownButtonProps {
  isUnlocked: boolean;
  isSequenceBusy?: boolean;
  isHidden?: boolean;
  hasPlayedThisSession: boolean;
  onActivate: () => void;
}

export const CelebrateCrownButton = forwardRef<
  HTMLButtonElement,
  CelebrateCrownButtonProps
>(function CelebrateCrownButton(
  {
    isUnlocked,
    isSequenceBusy = false,
    isHidden = false,
    hasPlayedThisSession,
    onActivate,
  },
  forwardedRef
) {
  const localRef = useRef<HTMLButtonElement | null>(null);

  const setRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      localRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const el = localRef.current;
      if (!el || !isUnlocked || isSequenceBusy) return;
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      el.style.setProperty("--mx", `${x.toFixed(1)}%`);
      el.style.setProperty("--my", `${y.toFixed(1)}%`);
    },
    [isUnlocked, isSequenceBusy]
  );

  const isDisabled = !isUnlocked || isSequenceBusy || isHidden;
  const label = hasPlayedThisSession ? "Celebrate Again" : "Celebrate";

  if (isDisabled) {
    return (
      <button
        ref={setRefs}
        type="button"
        disabled
        tabIndex={isHidden ? -1 : undefined}
        aria-disabled="true"
        aria-hidden={isHidden || undefined}
        aria-label={
          isSequenceBusy
            ? `${label} (sequence in progress)`
            : "Celebrate (locked until milestone date)"
        }
        className="relative inline-flex items-center justify-center w-[212px] sm:w-[248px] h-[50px] sm:h-[54px] rounded-full border border-[var(--btn-glass-locked-border)] bg-[var(--btn-glass-locked-bg)] backdrop-blur-md text-[15px] sm:text-[16px] font-light tracking-[0.03em] text-[var(--text-muted)]/55 transition-all duration-700 cursor-not-allowed select-none"
      >
        {label}
      </button>
    );
  }

  return (
    <button
      ref={setRefs}
      type="button"
      onClick={onActivate}
      onPointerMove={handlePointerMove}
      style={
        {
          "--mx": "50%",
          "--my": "50%",
          boxShadow: "var(--btn-glass-shadow)",
          WebkitBackdropFilter: "blur(12px)",
        } as React.CSSProperties
      }
      className="group relative overflow-hidden inline-flex items-center justify-center w-[212px] sm:w-[248px] h-[50px] sm:h-[54px] rounded-full border border-[var(--border-glass)] hover:border-[var(--border-glass-hover)] bg-[var(--btn-glass-bg)] hover:bg-[var(--btn-glass-bg-hover)] backdrop-blur-md text-[15px] sm:text-[16px] font-light tracking-[0.03em] text-[var(--text-primary)] active:scale-[0.985] transition-all duration-500 cursor-pointer select-none"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{
          background:
            "radial-gradient(120px circle at var(--mx) var(--my), var(--btn-sheen-color), transparent 70%)",
        }}
      />
      <span className="relative z-10">{label}</span>
    </button>
  );
});
