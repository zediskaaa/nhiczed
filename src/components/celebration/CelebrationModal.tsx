"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { resolveCelebrationModule } from "@/celebrations/registry";
import { deriveCelebrationTheme } from "@/editions/theme-bridge";
import type { SculptureEdition } from "@/editions/types";
import type { PersistedMilestoneGuessRecord } from "@/guess/types";
import type {
  BrokenDownDuration,
  MilestoneIdentity,
} from "@/lib/timepiece-engine";

interface CelebrationModalProps {
  isOpen: boolean;
  theme?: "dark" | "light";
  milestone: MilestoneIdentity;
  activeEdition: SculptureEdition;
  guessRecord?: PersistedMilestoneGuessRecord | null;
  remainingCountdown: BrokenDownDuration;
  isConcludingGracefully: boolean;
  replayCount: number;
  onReplay: () => void;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const EXIT_TRANSITION_MS = 460;

export function CelebrationModal({
  isOpen,
  theme: uiTheme = "dark",
  milestone,
  activeEdition,
  guessRecord = null,
  remainingCountdown,
  isConcludingGracefully,
  replayCount,
  onReplay,
  onClose,
}: CelebrationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isPresented, setIsPresented] = useState(false);

  const theme = useMemo(
    () => deriveCelebrationTheme(activeEdition, uiTheme),
    [activeEdition, uiTheme]
  );

  // Smooth spatial mount/unmount lifecycle so both entrance and exit glide cleanly
  useEffect(() => {
    if (isOpen) {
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

  // Accessible focus management & Escape handling while open
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = setTimeout(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables =
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    }, 120);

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
      clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const resolvedModule = resolveCelebrationModule(milestone);
  const ActiveCelebrationComponent = resolvedModule.Component;

  const showSurface = isPresented && !isConcludingGracefully;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={milestone.celebrationHeadline}
    >
      {/* Translucent darkened veil preserving visibility of the animated 3D sculpture behind */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 transition-all duration-[520ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          backgroundColor: showSurface
            ? uiTheme === "light"
              ? "rgba(232, 228, 220, 0.58)"
              : "rgba(6, 8, 10, 0.56)"
            : uiTheme === "light"
              ? "rgba(232, 228, 220, 0)"
              : "rgba(6, 8, 10, 0)",
          backdropFilter: showSurface ? "blur(10px)" : "blur(0px)",
          WebkitBackdropFilter: showSurface ? "blur(10px)" : "blur(0px)",
        }}
      />

      {/* Dynamically Material-Synchronized Translucent Sculpture Reveal Surface */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-[388px] my-auto rounded-[28px] overflow-hidden outline-none transition-all duration-[640ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          background: theme.glassSurfaceBg,
          border: `1px solid ${theme.borderColor}`,
          boxShadow: theme.layeredShadow,
          backdropFilter: "blur(24px) saturate(125%)",
          WebkitBackdropFilter: "blur(24px) saturate(125%)",
          opacity: showSurface ? 1 : 0,
          transform: showSurface
            ? "translateY(0px)"
            : "translateY(10px)",
        }}
      >
        {/* Directional Top Rim Glass Refraction Glint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: theme.rimHighlightGradient }}
        />

        {/* Restrained Ambient Edition Halo Behind Miniature Sculpture & Numeral */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: theme.ambientHaloRadial }}
        />

        <ActiveCelebrationComponent
          uiTheme={uiTheme}
          milestone={milestone}
          activeEdition={activeEdition}
          guessRecord={guessRecord}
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
