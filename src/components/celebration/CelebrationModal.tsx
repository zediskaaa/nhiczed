"use client";

import { useEffect, useRef } from "react";
import { resolveCelebrationModule } from "@/celebrations/registry";
import type {
  BrokenDownDuration,
  MilestoneIdentity,
} from "@/lib/timepiece-engine";

interface CelebrationModalProps {
  isOpen: boolean;
  milestone: MilestoneIdentity;
  remainingCountdown: BrokenDownDuration;
  isConcludingGracefully: boolean;
  replayCount: number;
  onReplay: () => void;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function CelebrationModal({
  isOpen,
  milestone,
  remainingCountdown,
  isConcludingGracefully,
  replayCount,
  onReplay,
  onClose,
}: CelebrationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables =
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resolvedModule = resolveCelebrationModule(milestone);
  const ActiveCelebrationComponent = resolvedModule.Component;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-8 overflow-y-auto transition-opacity duration-700 ${
        isConcludingGracefully
          ? "opacity-0 duration-[2200ms] delay-700"
          : "opacity-100"
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={milestone.celebrationHeadline}
    >
      {/* Translucent smoked-glass backdrop preserving depth of the 3D scene behind */}
      <div
        className="fixed inset-0 backdrop-blur-2xl transition-opacity duration-700"
        style={{ backgroundColor: "var(--surface-scrim)" }}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`relative z-10 w-full max-w-lg my-auto rounded-[28px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] backdrop-blur-2xl text-[var(--text-primary)] shadow-[0_32px_96px_rgba(0,0,0,0.75)] outline-none transition-all duration-700 ${
          isConcludingGracefully
            ? "scale-[0.97] opacity-75"
            : "scale-100 opacity-100"
        }`}
      >
        <ActiveCelebrationComponent
          milestone={milestone}
          remainingCountdown={remainingCountdown}
          isConcludingGracefully={isConcludingGracefully}
          replayCount={replayCount}
          onReplay={onReplay}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
