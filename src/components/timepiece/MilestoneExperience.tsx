"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CelebrationModal } from "@/components/celebration/CelebrationModal";
import { CelebrateCrownButton } from "@/components/timepiece/CelebrateCrownButton";
import { CountdownReadout } from "@/components/timepiece/CountdownReadout";
import { MILESTONE_CONFIG } from "@/config/milestone.config";
import {
  getEditionByIdOrKey,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { useTimepieceState } from "@/hooks/useTimepieceState";
import {
  breakDownSeconds,
  type MilestoneIdentity,
} from "@/lib/timepiece-engine";

const IntertwinedRingsScene = dynamic(
  () =>
    import("@/components/three/IntertwinedRingsScene").then(
      (mod) => mod.IntertwinedRingsScene
    ),
  { ssr: false }
);

const DevEditionStudio = dynamic(
  () =>
    import("@/components/dev/DevEditionStudio").then(
      (mod) => mod.DevEditionStudio
    ),
  { ssr: false }
);

const ZERO_COUNTDOWN = breakDownSeconds(0, false);
const SEEN_EDITION_STORAGE_KEY = "nhiczed:v1:seen-edition";

export function MilestoneExperience() {
  const { snapshot, isHydrated } = useTimepieceState(MILESTONE_CONFIG);

  // Authoritative calendar-driven monthly editions
  const calendarTargetEdition = useMemo(
    () =>
      resolveEditionForYearMonth(
        snapshot.activeEdition.year,
        snapshot.activeEdition.month,
        MILESTONE_CONFIG.anniversaryMonth
      ),
    [snapshot.activeEdition.year, snapshot.activeEdition.month]
  );

  const calendarPreviousEdition = useMemo(
    () =>
      resolveEditionForYearMonth(
        snapshot.previousEdition.year,
        snapshot.previousEdition.month,
        MILESTONE_CONFIG.anniversaryMonth
      ),
    [snapshot.previousEdition.year, snapshot.previousEdition.month]
  );

  // Active 3D Sculpture Edition & Evolution Orchestration State
  const [overrideTargetEdition, setOverrideTargetEdition] =
    useState<SculptureEdition | null>(null);
  const [evolutionSourceEdition, setEvolutionSourceEdition] =
    useState<SculptureEdition | null>(null);
  const [evolutionStyleOverride, setEvolutionStyleOverride] =
    useState<EvolutionStyleId | null>(null);
  const [evolutionRunId, setEvolutionRunId] = useState(0);

  // Development-only preview studio visibility (strictly separate from production UI)
  const [isDevStudioOpen, setIsDevStudioOpen] = useState(false);

  const effectiveTargetEdition = overrideTargetEdition ?? calendarTargetEdition;
  const effectiveSourceEdition =
    evolutionSourceEdition ?? calendarPreviousEdition;

  const hasCheckedInitialVisitRef = useRef(false);
  const trackedCalendarKeyRef = useRef<string | null>(null);

  // 1. Handle URL dev preview parameters (?studio=1, ?edition=..., ?evolve=1) & First-Visit Evolution
  useEffect(() => {
    if (!isHydrated || hasCheckedInitialVisitRef.current) return;
    hasCheckedInitialVisitRef.current = true;
    trackedCalendarKeyRef.current = calendarTargetEdition.id;

    const isDevEnv = process.env.NODE_ENV !== "production";
    const params = new URLSearchParams(window.location.search);

    if (isDevEnv) {
      if (params.get("studio") === "1") {
        setIsDevStudioOpen(true);
      }

      const requestedEditionParam = params.get("edition");
      const requestedStyleParam = params.get("evolveStyle") as EvolutionStyleId | null;
      const forceEvolveParam = params.get("evolve") === "1";

      if (requestedEditionParam) {
        const customEd = getEditionByIdOrKey(
          requestedEditionParam,
          MILESTONE_CONFIG.anniversaryMonth
        );
        if (customEd) {
          setOverrideTargetEdition(customEd);
          if (forceEvolveParam) {
            setEvolutionSourceEdition(calendarTargetEdition);
            setEvolutionStyleOverride(requestedStyleParam);
            setEvolutionRunId((r) => r + 1);
          }
          return;
        }
      }

      if (forceEvolveParam) {
        setEvolutionSourceEdition(calendarPreviousEdition);
        setEvolutionStyleOverride(requestedStyleParam);
        setEvolutionRunId((r) => r + 1);
        return;
      }
    }

    // Production & Standard Behavior:
    // Play the 5-phase evolution once upon the visitor's FIRST visit to a new monthly edition,
    // without forcing a replay on subsequent page refreshes.
    try {
      const previouslySeenKey = window.localStorage.getItem(
        SEEN_EDITION_STORAGE_KEY
      );
      if (previouslySeenKey !== calendarTargetEdition.id) {
        const priorEd = previouslySeenKey
          ? getEditionByIdOrKey(
              previouslySeenKey,
              MILESTONE_CONFIG.anniversaryMonth
            ) ?? calendarPreviousEdition
          : calendarPreviousEdition;

        window.localStorage.setItem(
          SEEN_EDITION_STORAGE_KEY,
          calendarTargetEdition.id
        );
        setEvolutionSourceEdition(priorEd);
        setEvolutionStyleOverride(null);
        setEvolutionRunId((r) => r + 1);
      }
    } catch {
      // Ignore storage access errors in private browsing modes
    }
  }, [isHydrated, calendarTargetEdition, calendarPreviousEdition]);

  // 2. Live Midnight Monthly / Anniversary Evolution Transition (while visitor is watching live)
  useEffect(() => {
    if (!isHydrated || !hasCheckedInitialVisitRef.current) return;
    if (overrideTargetEdition !== null) return;

    if (
      trackedCalendarKeyRef.current !== null &&
      trackedCalendarKeyRef.current !== calendarTargetEdition.id
    ) {
      const previousKey = trackedCalendarKeyRef.current;
      trackedCalendarKeyRef.current = calendarTargetEdition.id;

      const fromEd =
        getEditionByIdOrKey(previousKey, MILESTONE_CONFIG.anniversaryMonth) ??
        calendarPreviousEdition;

      try {
        window.localStorage.setItem(
          SEEN_EDITION_STORAGE_KEY,
          calendarTargetEdition.id
        );
      } catch {
        // Ignore
      }

      setEvolutionSourceEdition(fromEd);
      setEvolutionStyleOverride(null);
      setEvolutionRunId((r) => r + 1);
    }
  }, [
    isHydrated,
    calendarTargetEdition,
    calendarPreviousEdition,
    overrideTargetEdition,
  ]);

  // 3. Development-only keyboard shortcut (Shift + E) to toggle Dev Studio locally
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === "E" || e.key === "e")) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
        e.preventDefault();
        setIsDevStudioOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // --- Celebration Experience Modal State (Strictly Separate from Monthly Evolution) ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConcludingGracefully, setIsConcludingGracefully] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [playedMilestoneKey, setPlayedMilestoneKey] = useState<string | null>(
    null
  );
  const [lockedModalMilestone, setLockedModalMilestone] =
    useState<MilestoneIdentity | null>(null);

  const celebrateButtonRef = useRef<HTMLButtonElement>(null);
  const wordmarkRef = useRef<HTMLHeadingElement>(null);
  const gracefulCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const restoreFocusAfterModal = useCallback((canFocusCelebrate: boolean) => {
    requestAnimationFrame(() => {
      if (
        canFocusCelebrate &&
        celebrateButtonRef.current &&
        !celebrateButtonRef.current.disabled
      ) {
        celebrateButtonRef.current.focus();
      } else if (wordmarkRef.current) {
        wordmarkRef.current.focus();
      }
    });
  }, []);

  const handleOpenCelebration = useCallback(() => {
    if (!snapshot.isCelebrateUnlocked) return;
    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }
    setLockedModalMilestone(snapshot.milestone);
    setIsConcludingGracefully(false);
    setPlayedMilestoneKey(snapshot.milestone.key);
    setReplayCount((c) => c + 1);
    setIsModalOpen(true);
  }, [snapshot.isCelebrateUnlocked, snapshot.milestone]);

  const handleCloseCelebration = useCallback(() => {
    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }
    setIsModalOpen(false);
    setIsConcludingGracefully(false);
    restoreFocusAfterModal(snapshot.isCelebrateUnlocked);
  }, [restoreFocusAfterModal, snapshot.isCelebrateUnlocked]);

  const handleReplayCelebration = useCallback(() => {
    if (isConcludingGracefully) return;
    setReplayCount((c) => c + 1);
  }, [isConcludingGracefully]);

  useEffect(() => {
    if (
      isModalOpen &&
      !snapshot.isCelebrateUnlocked &&
      !isConcludingGracefully
    ) {
      setIsConcludingGracefully(true);
      gracefulCloseTimerRef.current = setTimeout(() => {
        setIsModalOpen(false);
        setIsConcludingGracefully(false);
        restoreFocusAfterModal(false);
      }, MILESTONE_CONFIG.visualBehavior.gracefulConclusionDurationMs);
    }
  }, [
    isModalOpen,
    snapshot.isCelebrateUnlocked,
    isConcludingGracefully,
    restoreFocusAfterModal,
  ]);

  useEffect(() => {
    return () => {
      if (gracefulCloseTimerRef.current) {
        clearTimeout(gracefulCloseTimerRef.current);
      }
    };
  }, []);

  // Dev Studio Callbacks
  const handleDevTriggerEvolution = useCallback(
    (nextEd: SculptureEdition, styleOverride: EvolutionStyleId | null) => {
      setEvolutionSourceEdition(effectiveTargetEdition);
      setOverrideTargetEdition(nextEd);
      setEvolutionStyleOverride(styleOverride);
      setEvolutionRunId((r) => r + 1);
    },
    [effectiveTargetEdition]
  );

  const handleDevSnapEdition = useCallback((ed: SculptureEdition) => {
    setOverrideTargetEdition(ed);
    setEvolutionStyleOverride(null);
  }, []);

  const handleDevResetLive = useCallback(() => {
    setOverrideTargetEdition(null);
    setEvolutionStyleOverride(null);
  }, []);

  const isCelebration = snapshot.mode === "celebration";
  const modalMilestone = lockedModalMilestone ?? snapshot.milestone;
  const modalCountdown = isCelebration ? snapshot.countdown : ZERO_COUNTDOWN;
  const hasPlayedCurrentMilestone =
    playedMilestoneKey === snapshot.milestone.key;

  return (
    <div
      data-mode={snapshot.mode}
      data-milestone={snapshot.milestone.kind}
      className="scene-backdrop relative min-h-dvh w-full flex flex-col overflow-hidden select-none"
    >
      {/* Interactive Full-Viewport 3D Kinetic Centerpiece */}
      <IntertwinedRingsScene
        mode={snapshot.mode}
        targetEdition={effectiveTargetEdition}
        sourceEdition={effectiveSourceEdition}
        evolutionRunId={evolutionRunId}
        evolutionStyleOverride={evolutionStyleOverride}
        isCelebratingModalOpen={isModalOpen}
      />

      {/* Minimalist Upper-Left Wordmark (pointer-events-none so 3D drag works unobstructed everywhere) */}
      <header className="pointer-events-none relative z-10 w-full px-7 pt-7 sm:px-12 sm:pt-10 flex items-center justify-between animate-scene-entrance">
        <h1
          ref={wordmarkRef}
          tabIndex={-1}
          className="text-xs sm:text-[13px] font-medium uppercase tracking-[0.28em] text-[var(--text-primary)]/92 outline-none"
        >
          {MILESTONE_CONFIG.brandCrest}
        </h1>
      </header>

      {/* Centered Floating Countdown & Translucent Celebrate CTA */}
      <main
        className={`pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-12 sm:pb-16 transition-opacity duration-700 ${
          isHydrated ? "opacity-100 animate-scene-entrance" : "opacity-0"
        }`}
      >
        <div className="flex flex-col items-center mt-6 sm:mt-8">
          <CountdownReadout
            mode={snapshot.mode}
            milestone={snapshot.milestone}
            countdown={snapshot.countdown}
          />

          <div className="pointer-events-auto mt-9 sm:mt-12">
            <CelebrateCrownButton
              ref={celebrateButtonRef}
              isUnlocked={snapshot.isCelebrateUnlocked}
              hasPlayedThisSession={hasPlayedCurrentMilestone}
              onActivate={handleOpenCelebration}
            />
          </div>
        </div>
      </main>

      {/* Development-Only Preview Studio (Never rendered in production or normal view) */}
      {process.env.NODE_ENV !== "production" && isDevStudioOpen ? (
        <DevEditionStudio
          activeEdition={effectiveTargetEdition}
          onTriggerEvolution={handleDevTriggerEvolution}
          onSnapEdition={handleDevSnapEdition}
          onResetToLiveCalendar={handleDevResetLive}
          onCloseStudio={() => setIsDevStudioOpen(false)}
        />
      ) : null}

      {/* Modular Celebration Experience (Exclusively Triggered by Celebrate Button) */}
      <CelebrationModal
        isOpen={isModalOpen}
        milestone={modalMilestone}
        remainingCountdown={modalCountdown}
        isConcludingGracefully={isConcludingGracefully}
        replayCount={replayCount}
        onReplay={handleReplayCelebration}
        onClose={handleCloseCelebration}
      />
    </div>
  );
}
