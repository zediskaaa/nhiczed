"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { CelebrationModal } from "@/components/celebration/CelebrationModal";
import type { SculptureSequenceCommand } from "@/components/three/IntertwinedRingsScene";
import { CelebrateCrownButton } from "@/components/timepiece/CelebrateCrownButton";
import { CountdownReadout } from "@/components/timepiece/CountdownReadout";
import { MILESTONE_CONFIG } from "@/config/milestone.config";
import {
  MATERIAL_EDITION_PRESETS,
  getEditionByIdOrKey,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { useTimepieceState } from "@/hooks/useTimepieceState";
import { cinematicAudio } from "@/lib/cinematic-audio";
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
const INITIAL_FALLBACK_EDITION = MATERIAL_EDITION_PRESETS["brushed-titanium"];

export function MilestoneExperience() {
  const { snapshot, isHydrated } = useTimepieceState(MILESTONE_CONFIG);

  // Authoritative calendar-driven monthly editions (never randomly regenerated)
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
      ) ?? INITIAL_FALLBACK_EDITION,
    [snapshot.previousEdition.year, snapshot.previousEdition.month]
  );

  // Active 3D Sculpture Edition & Coordinated Sequence Command State
  const [devOverrideEdition, setDevOverrideEdition] =
    useState<SculptureEdition | null>(null);
  const [sequenceCommand, setSequenceCommand] =
    useState<SculptureSequenceCommand | null>(null);
  const [isEvolutionActive, setIsEvolutionActive] = useState(false);
  const [isReplaySequenceRunning, setIsReplaySequenceRunning] = useState(false);
  const [isDevStudioOpen, setIsDevStudioOpen] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  useEffect(() => {
    setIsAudioMuted(cinematicAudio.isMuted());
  }, []);

  const handleToggleMute = useCallback(() => {
    cinematicAudio.unlock();
    const nextMuted = cinematicAudio.toggleMute();
    setIsAudioMuted(nextMuted);
  }, []);

  const effectiveActiveEdition = devOverrideEdition ?? calendarTargetEdition;

  const commandCounterRef = useRef(0);
  const hasCheckedInitialVisitRef = useRef(false);
  const trackedCalendarKeyRef = useRef<string | null>(null);
  const activeReplayMilestoneRef = useRef<MilestoneIdentity | null>(null);
  const isCelebrateUnlockedRef = useRef(snapshot.isCelebrateUnlocked);

  useEffect(() => {
    isCelebrateUnlockedRef.current = snapshot.isCelebrateUnlocked;
  }, [snapshot.isCelebrateUnlocked]);

  const dispatchCommand = useCallback(
    (
      kind: SculptureSequenceCommand["kind"],
      fromEdition: SculptureEdition,
      toEdition: SculptureEdition,
      styleOverride?: EvolutionStyleId | null,
      playbackRate = 1.0
    ) => {
      commandCounterRef.current += 1;
      setIsEvolutionActive(kind === "evolve" || kind === "replay-full");
      setSequenceCommand({
        id: commandCounterRef.current,
        kind,
        fromEdition,
        toEdition,
        styleOverride: styleOverride ?? null,
        playbackRate,
      });
    },
    []
  );

  // 1. Handle dev URL presets (?studio=1, ?edition=..., ?evolve=1) & First-Visit Monthly Evolution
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
      const requestedStyleParam = params.get(
        "evolveStyle"
      ) as EvolutionStyleId | null;
      const forceEvolveParam = params.get("evolve") === "1";

      if (requestedEditionParam) {
        const customEd = getEditionByIdOrKey(
          requestedEditionParam,
          MILESTONE_CONFIG.anniversaryMonth
        );
        if (customEd) {
          setDevOverrideEdition(customEd);
          if (forceEvolveParam) {
            dispatchCommand(
              "evolve",
              calendarTargetEdition,
              customEd,
              requestedStyleParam
            );
          } else {
            dispatchCommand("snap", customEd, customEd);
          }
          return;
        }
      }

      if (forceEvolveParam) {
        dispatchCommand(
          "evolve",
          calendarPreviousEdition,
          calendarTargetEdition,
          requestedStyleParam
        );
        return;
      }
    }

    // Standard Behavior: Play the 6-phase evolution once upon the visitor's FIRST visit
    // to a newly arrived monthly edition, without forcing replays on subsequent page refreshes.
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
        dispatchCommand("evolve", priorEd, calendarTargetEdition);
      }
    } catch {
      // Ignore storage access errors in private browsing modes
    }
  }, [
    isHydrated,
    calendarTargetEdition,
    calendarPreviousEdition,
    dispatchCommand,
  ]);

  // 2. Live Midnight Monthly / Anniversary Evolution (while visitor stays on page across 12:00 AM on the 3rd)
  useEffect(() => {
    if (!isHydrated || !hasCheckedInitialVisitRef.current) return;
    if (devOverrideEdition !== null) return;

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

      dispatchCommand("evolve", fromEd, calendarTargetEdition);
    }
  }, [
    isHydrated,
    calendarTargetEdition,
    calendarPreviousEdition,
    devOverrideEdition,
    dispatchCommand,
  ]);

  // 3. Development-only keyboard shortcut (Shift + E) to toggle Dev Sculpture Studio locally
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

  // --- Celebration Experience & Full Celebrate Again Replay Pipeline ---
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

  /**
   * Launches the complete Celebrate Again experience:
   * 1. Suspends drag interactions and hides modal cleanly.
   * 2. Rewinds the sculpture smoothly to the EXACT previous month's material edition.
   * 3. Holds briefly in anticipation so the previous form is unmistakable.
   * 4. Replays the full 6-phase cinematic evolution from previous -> current edition.
   * 5. Opens the associated manually configured celebration modal upon final reveal.
   * Zero mutation to milestone counters, dates, stored keys, or countdown timers.
   */
  const startFullCelebrationReplay = useCallback(() => {
    if (!snapshot.isCelebrateUnlocked || isReplaySequenceRunning) return;
    cinematicAudio.unlock();

    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }

    setIsModalOpen(false);
    setIsConcludingGracefully(false);
    setIsReplaySequenceRunning(true);
    activeReplayMilestoneRef.current = snapshot.milestone;

    // Strict Replay State Integrity: always replay the exact previous -> current edition pair
    const targetEd = devOverrideEdition ?? calendarTargetEdition;
    const prevEd =
      calendarPreviousEdition.id === targetEd.id
        ? INITIAL_FALLBACK_EDITION
        : calendarPreviousEdition;

    dispatchCommand("replay-full", prevEd, targetEd);
  }, [
    snapshot.isCelebrateUnlocked,
    snapshot.milestone,
    isReplaySequenceRunning,
    devOverrideEdition,
    calendarTargetEdition,
    calendarPreviousEdition,
    dispatchCommand,
  ]);

  const handleCelebrateButtonClick = useCallback(() => {
    if (!snapshot.isCelebrateUnlocked || isReplaySequenceRunning) return;
    cinematicAudio.unlock();

    const hasAlreadyPlayed = playedMilestoneKey === snapshot.milestone.key;
    if (hasAlreadyPlayed) {
      startFullCelebrationReplay();
      return;
    }

    // First Celebrate click on this celebration day opens the configured celebration module directly
    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }
    setLockedModalMilestone(snapshot.milestone);
    setIsConcludingGracefully(false);
    setPlayedMilestoneKey(snapshot.milestone.key);
    setReplayCount((c) => c + 1);
    setIsModalOpen(true);
  }, [
    snapshot.isCelebrateUnlocked,
    snapshot.milestone,
    isReplaySequenceRunning,
    playedMilestoneKey,
    startFullCelebrationReplay,
  ]);

  const handleRevealReady = useCallback(
    (_commandId: number, kind: SculptureSequenceCommand["kind"]) => {
      if (kind !== "replay-full") return;

      // Seamlessly fold the Celebration Modal & 13->14 Milestone Reveal directly into
      // the final settlement sweep of the evolution sequence (no abrupt jump cut).
      if (!isCelebrateUnlockedRef.current) {
        activeReplayMilestoneRef.current = null;
        return;
      }

      const milestoneToShow =
        activeReplayMilestoneRef.current ?? snapshot.milestone;
      activeReplayMilestoneRef.current = null;

      setLockedModalMilestone(milestoneToShow);
      setIsConcludingGracefully(false);
      setPlayedMilestoneKey(milestoneToShow.key);
      setReplayCount((c) => c + 1);
      setIsModalOpen(true);
    },
    [snapshot.milestone]
  );

  const handleSequenceComplete = useCallback(
    (_commandId: number, kind: SculptureSequenceCommand["kind"]) => {
      setSequenceCommand(null);
      setIsEvolutionActive(false);
      if (kind !== "replay-full") return;
      setIsReplaySequenceRunning(false);
    },
    []
  );

  const handleCloseCelebration = useCallback(() => {
    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }
    setIsModalOpen(false);
    setIsConcludingGracefully(false);
    restoreFocusAfterModal(snapshot.isCelebrateUnlocked);
  }, [restoreFocusAfterModal, snapshot.isCelebrateUnlocked]);

  // Graceful conclusion if 12:00 AM on the 4th strikes while the Celebration Modal is open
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
    (
      nextEd: SculptureEdition,
      styleOverride: EvolutionStyleId | null,
      playbackRate = 1.0
    ) => {
      cinematicAudio.unlock();
      const prev = effectiveActiveEdition;
      setDevOverrideEdition(nextEd);
      dispatchCommand("evolve", prev, nextEd, styleOverride, playbackRate);
    },
    [effectiveActiveEdition, dispatchCommand]
  );

  const handleDevTestFullReplay = useCallback(
    (playbackRate = 1.0) => {
      if (isReplaySequenceRunning) return;
      cinematicAudio.unlock();
      const targetEd = effectiveActiveEdition;
      const prevEd =
        calendarPreviousEdition.id === targetEd.id
          ? INITIAL_FALLBACK_EDITION
          : calendarPreviousEdition;
      setIsReplaySequenceRunning(true);
      dispatchCommand("replay-full", prevEd, targetEd, null, playbackRate);
    },
    [
      isReplaySequenceRunning,
      effectiveActiveEdition,
      calendarPreviousEdition,
      dispatchCommand,
    ]
  );

  const handleDevSnapEdition = useCallback(
    (ed: SculptureEdition) => {
      cinematicAudio.stopActiveSequence(0.1);
      setIsReplaySequenceRunning(false);
      setDevOverrideEdition(ed);
      dispatchCommand("snap", ed, ed);
    },
    [dispatchCommand]
  );

  const handleDevResetLive = useCallback(() => {
    cinematicAudio.stopActiveSequence(0.1);
    setIsReplaySequenceRunning(false);
    setDevOverrideEdition(null);
    dispatchCommand("snap", calendarTargetEdition, calendarTargetEdition);
  }, [calendarTargetEdition, dispatchCommand]);

  // Complete Cinematic HUD Isolation:
  // Completely hides the countdown, heading, units, wordmark, and Celebrate button during ALL
  // evolutions AND while the Celebration Modal is open (zero faint ghost text, zero focus/pointer leakage).
  const isCinematicHudHidden = isEvolutionActive || isModalOpen;
  const [isHudVisibilityRemoved, setIsHudVisibilityRemoved] = useState(false);

  useEffect(() => {
    if (isCinematicHudHidden) {
      const hideTimer = setTimeout(() => {
        setIsHudVisibilityRemoved(true);
      }, 480);
      return () => clearTimeout(hideTimer);
    }
    setIsHudVisibilityRemoved(false);
  }, [isCinematicHudHidden]);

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
      {/* Interactive Full-Viewport 3D Kinetic Sculpture with Rigid-Body Physics */}
      <IntertwinedRingsScene
        mode={snapshot.mode}
        activeEdition={effectiveActiveEdition}
        sequenceCommand={sequenceCommand}
        isCelebratingModalOpen={isModalOpen}
        onRevealReady={handleRevealReady}
        onSequenceComplete={handleSequenceComplete}
      />

      {/* Minimalist Upper-Left Wordmark (dissolves in cinematic state) & Discreet Upper-Right Mute Control */}
      <header className="pointer-events-none relative z-10 w-full px-7 pt-6 sm:px-12 sm:pt-9 flex items-center justify-between animate-scene-entrance">
        <h1
          ref={wordmarkRef}
          tabIndex={-1}
          aria-hidden={isCinematicHudHidden}
          className="text-xs sm:text-[13px] font-medium uppercase tracking-[0.28em] text-[var(--text-primary)]/92 outline-none will-change-[opacity,transform,filter]"
          style={{
            transitionProperty: "opacity, transform, filter",
            transitionDuration: isCinematicHudHidden ? "360ms" : "580ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            opacity: isCinematicHudHidden ? 0 : 1,
            transform: isCinematicHudHidden ? "translateY(-8px)" : "translateY(0px)",
            filter: isCinematicHudHidden ? "blur(6px)" : "blur(0px)",
            visibility: isHudVisibilityRemoved ? "hidden" : "visible",
          }}
        >
          {MILESTONE_CONFIG.brandCrest}
        </h1>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={isAudioMuted}
          aria-label={isAudioMuted ? "Unmute sound" : "Mute sound"}
          className="pointer-events-auto inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2.5 rounded-full text-[var(--text-muted)]/60 hover:text-[var(--text-primary)] transition-colors duration-300 cursor-pointer"
        >
          {isAudioMuted ? (
            <SpeakerSlash size={16} weight="light" aria-hidden="true" />
          ) : (
            <SpeakerHigh size={16} weight="light" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Centered Floating Countdown & Translucent Celebrate CTA — 100% Hidden & Non-Interactive During Evolution/Celebration */}
      <main
        aria-hidden={isCinematicHudHidden}
        className={`pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-12 sm:pb-16 transition-opacity duration-500 ${
          !isHydrated ? "opacity-0" : "opacity-100"
        }`}
        style={{
          visibility: isHudVisibilityRemoved ? "hidden" : "visible",
        }}
      >
        <div className="flex flex-col items-center mt-6 sm:mt-8">
          <CountdownReadout
            mode={snapshot.mode}
            milestone={snapshot.milestone}
            countdown={snapshot.countdown}
            isHidden={isCinematicHudHidden}
          />

          <div
            className={`${
              isCinematicHudHidden || isReplaySequenceRunning
                ? "pointer-events-none"
                : "pointer-events-auto"
            } mt-9 sm:mt-12 will-change-[opacity,transform,filter]`}
            style={{
              transitionProperty: "opacity, transform, filter",
              transitionDuration: isCinematicHudHidden ? "360ms" : "600ms",
              transitionDelay: isCinematicHudHidden ? "130ms" : "240ms",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              opacity: isCinematicHudHidden ? 0 : 1,
              transform: isCinematicHudHidden
                ? "translateY(10px) scale(0.96)"
                : "translateY(0px) scale(1)",
              filter: isCinematicHudHidden ? "blur(8px)" : "blur(0px)",
            }}
          >
            <CelebrateCrownButton
              ref={celebrateButtonRef}
              isUnlocked={snapshot.isCelebrateUnlocked}
              isSequenceBusy={isReplaySequenceRunning || isEvolutionActive}
              isHidden={isCinematicHudHidden}
              hasPlayedThisSession={hasPlayedCurrentMilestone}
              onActivate={handleCelebrateButtonClick}
            />
          </div>
        </div>
      </main>

      {/* Development-Only Preview Studio (Never rendered in production or normal view) */}
      {process.env.NODE_ENV !== "production" && isDevStudioOpen ? (
        <DevEditionStudio
          activeEdition={effectiveActiveEdition}
          isBusy={isReplaySequenceRunning}
          onTriggerEvolution={handleDevTriggerEvolution}
          onTestFullReplay={handleDevTestFullReplay}
          onSnapEdition={handleDevSnapEdition}
          onResetToLiveCalendar={handleDevResetLive}
          onCloseStudio={() => setIsDevStudioOpen(false)}
        />
      ) : null}

      {/* Modular Celebration Experience synchronized dynamically to the active 3D sculpture edition */}
      <CelebrationModal
        isOpen={isModalOpen}
        milestone={modalMilestone}
        activeEdition={effectiveActiveEdition}
        remainingCountdown={modalCountdown}
        isConcludingGracefully={isConcludingGracefully}
        replayCount={replayCount}
        onReplay={startFullCelebrationReplay}
        onClose={handleCloseCelebration}
      />
    </div>
  );
}
