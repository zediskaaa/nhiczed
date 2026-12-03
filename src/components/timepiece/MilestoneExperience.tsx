"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CaretDown, Moon, SpeakerHigh, SpeakerSlash, Sun } from "@phosphor-icons/react";
import { SculptureBlueprintSection } from "@/components/blueprint/SculptureBlueprintSection";
import { CelebrationModal } from "@/components/celebration/CelebrationModal";
import { GuessColorOverlay } from "@/components/guess/GuessColorOverlay";
import type {
  RingGlowCommand,
  SculptureSequenceCommand,
} from "@/components/three/IntertwinedRingsScene";
import { CelebrateCrownButton } from "@/components/timepiece/CelebrateCrownButton";
import { CountdownReadout } from "@/components/timepiece/CountdownReadout";
import { MILESTONE_CONFIG } from "@/config/milestone.config";
import {
  CURATED_EDITION_LIST,
  MATERIAL_EDITION_PRESETS,
  getEditionByIdOrKey,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { GUESS_COLOR_CONFIG } from "@/guess/config";
import { generateGuessOptionsForMilestone } from "@/guess/options-generator";
import {
  clearMilestoneGuessRecord,
  readMilestoneGuessRecord,
  writeMilestoneGuessRecord,
} from "@/guess/persistence";
import type { PersistedMilestoneGuessRecord } from "@/guess/types";
import { useTimepieceState } from "@/hooks/useTimepieceState";
import { cinematicAudio } from "@/lib/cinematic-audio";
import {
  breakDownSeconds,
  computeDaysTogether,
  formatStartDateShortUpper,
  getMonthName,
  type CountdownMode,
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
const INITIAL_FALLBACK_EDITION = MATERIAL_EDITION_PRESETS["brushed-titanium"];
const THEME_STORAGE_KEY = "nhiczed:v1:theme";

export function MilestoneExperience() {
  const { snapshot, isHydrated } = useTimepieceState(MILESTONE_CONFIG);

  // Authoritative overlapping-randomized calendar editions (deterministic across refreshes & devices)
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

  // Active 3D Sculpture Edition, Guess State & Coordinated Sequence Command State
  const [devOverrideEdition, setDevOverrideEdition] =
    useState<SculptureEdition | null>(null);
  const [sequenceCommand, setSequenceCommand] =
    useState<SculptureSequenceCommand | null>(null);
  const [isEvolutionActive, setIsEvolutionActive] = useState(false);
  const [isReplaySequenceRunning, setIsReplaySequenceRunning] = useState(false);
  const [isGuessOverlayOpen, setIsGuessOverlayOpen] = useState(false);
  const [guessStorageVersion, setGuessStorageVersion] = useState(0);
  const [hasEntranceHudRevealed, setHasEntranceHudRevealed] = useState(false);
  const [ringGlowCommand, setRingGlowCommand] =
    useState<RingGlowCommand | null>(null);
  const [activeGlowingName, setActiveGlowingName] = useState<
    "zed" | "nhic" | "both" | null
  >(null);
  const [isDevStudioOpen, setIsDevStudioOpen] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isCleanWallpaperMode, setIsCleanWallpaperMode] = useState(false);
  const [isMidnightBtnEntering, setIsMidnightBtnEntering] = useState(false);

  const ringGlowCounterRef = useRef(0);
  const wordmarkGlowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (wordmarkGlowTimerRef.current) {
        clearTimeout(wordmarkGlowTimerRef.current);
      }
    };
  }, []);

  // Safety fallback so HUD always reveals even if WebGL is disabled/unavailable
  useEffect(() => {
    if (!isHydrated || hasEntranceHudRevealed) return;
    const fallbackTimer = setTimeout(() => {
      setHasEntranceHudRevealed(true);
    }, 3400);
    return () => clearTimeout(fallbackTimer);
  }, [isHydrated, hasEntranceHudRevealed]);

  const handleEntranceHudReady = useCallback(() => {
    setHasEntranceHudRevealed(true);
  }, []);

  useEffect(() => {
    setIsAudioMuted(cinematicAudio.isMuted());
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("clean") === "1") {
        setIsCleanWallpaperMode(true);
      }
      const queryTheme = params.get("theme");
      if (queryTheme === "light" || queryTheme === "dark") {
        setTheme(queryTheme);
      } else {
        const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme === "light" || savedTheme === "dark") {
          setTheme(savedTheme);
        }
      }
    } catch {
      // Ignore storage access errors (e.g. iOS Safari Private Browsing)
    }
  }, []);

  // Sync theme token attribute & iOS Safari dynamic browser chrome color
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    const themeColor = theme === "light" ? "#F3F1EC" : "#080A0C";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = themeColor;
  }, [theme]);

  // Global iOS / iPadOS Web Audio unlock: Apple WebKit strictly honors `touchend` & `click`
  // (not only `touchstart`/`pointerdown`) to switch AVAudioSession into Playback mode and
  // resume interrupted contexts after switching tabs or unlocking the device.
  useEffect(() => {
    const unlockOnGesture = () => {
      cinematicAudio.unlock();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        cinematicAudio.unlock();
      }
    };

    window.addEventListener("touchend", unlockOnGesture, { passive: true });
    window.addEventListener("click", unlockOnGesture, { passive: true });
    window.addEventListener("pointerdown", unlockOnGesture, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("touchend", unlockOnGesture);
      window.removeEventListener("click", unlockOnGesture);
      window.removeEventListener("pointerdown", unlockOnGesture);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    cinematicAudio.unlock();
    const nextMuted = cinematicAudio.toggleMute();
    setIsAudioMuted(nextMuted);
  }, []);

  const handleToggleTheme = useCallback(() => {
    cinematicAudio.unlock();
    setTheme((prev) => {
      const next: "dark" | "light" = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write restrictions
      }
      cinematicAudio.playThemeToggleChime(next);
      return next;
    });
  }, []);

  // Persisted Guess & Reveal state for the currently active celebration milestone.
  // Synchronous post-hydration read prevents any 1-frame flash of the upcoming color before reveal.
  const activeGuessRecord: PersistedMilestoneGuessRecord | null = useMemo(() => {
    void guessStorageVersion;
    if (!isHydrated || snapshot.mode !== "celebration") return null;
    return readMilestoneGuessRecord(snapshot.milestone.key);
  }, [
    isHydrated,
    snapshot.mode,
    snapshot.milestone.key,
    guessStorageVersion,
  ]);

  const isCurrentMilestoneRevealed = Boolean(activeGuessRecord?.revealed);

  // Surprise Concealment:
  // On an active celebration day BEFORE the visitor completes or skips Guess the Color,
  // keep the 3D sculpture, lighting, and atmosphere strictly in the PREVIOUS month's edition!
  // On ordinary days (after the celebration day passes), always display the current monthly edition.
  const isSurpriseConcealed =
    isHydrated &&
    snapshot.mode === "celebration" &&
    devOverrideEdition === null &&
    !isCurrentMilestoneRevealed &&
    !isEvolutionActive;

  const displayedEdition =
    devOverrideEdition ??
    (isSurpriseConcealed ? calendarPreviousEdition : calendarTargetEdition);

  // Deterministic 6 circular metallic swatches for the active celebration milestone
  const guessOptions = useMemo(() => {
    if (snapshot.mode !== "celebration") return [];
    const targetEd = devOverrideEdition ?? calendarTargetEdition;
    return generateGuessOptionsForMilestone(
      snapshot.milestone.key,
      targetEd,
      CURATED_EDITION_LIST,
      GUESS_COLOR_CONFIG
    );
  }, [
    snapshot.mode,
    snapshot.milestone.key,
    devOverrideEdition,
    calendarTargetEdition,
  ]);

  const commandCounterRef = useRef(0);
  const hasCheckedDevParamsRef = useRef(false);
  const activeReplayMilestoneRef = useRef<MilestoneIdentity | null>(null);
  const isCelebrateUnlockedRef = useRef(snapshot.isCelebrateUnlocked);
  const prevLiveModeRef = useRef<CountdownMode | null>(null);

  useEffect(() => {
    isCelebrateUnlockedRef.current = snapshot.isCelebrateUnlocked;
  }, [snapshot.isCelebrateUnlocked]);

  // Live Midnight Arrival Moment: when a visitor watches 11:59:59 PM -> 12:00:00 AM turn
  // into Celebration Day live, perform a non-spoiler dual-ring glow sweep + subtle chime
  // as the Celebrate button gracefully reveals (never spoils the upcoming color before Guess!).
  useEffect(() => {
    if (!isHydrated) return;
    const prevMode = prevLiveModeRef.current;
    prevLiveModeRef.current = snapshot.mode;

    if (prevMode === "normal" && snapshot.mode === "celebration") {
      setIsMidnightBtnEntering(true);
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsMidnightBtnEntering(false));
      });
      cinematicAudio.playMidnightArrivalChime();
      ringGlowCounterRef.current += 1;
      setRingGlowCommand({
        id: ringGlowCounterRef.current,
        target: "both",
      });
      setActiveGlowingName("both");
      if (wordmarkGlowTimerRef.current) {
        clearTimeout(wordmarkGlowTimerRef.current);
      }
      wordmarkGlowTimerRef.current = setTimeout(() => {
        setActiveGlowingName(null);
      }, 2400);
      return () => cancelAnimationFrame(raf);
    }
  }, [isHydrated, snapshot.mode]);

  const dispatchCommand = useCallback(
    (
      kind: SculptureSequenceCommand["kind"],
      fromEdition: SculptureEdition,
      toEdition: SculptureEdition,
      styleOverride?: EvolutionStyleId | null,
      playbackRate = 1.0,
      openModalOnReveal?: boolean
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
        openModalOnReveal:
          openModalOnReveal ?? kind === "replay-full",
      });
    },
    []
  );

  // 1. Handle development-only URL presets (?studio=1, ?edition=..., ?evolve=1)
  //    Never auto-evolves on normal celebration-day visits so the upcoming color remains a surprise!
  useEffect(() => {
    if (!isHydrated || hasCheckedDevParamsRef.current) return;
    hasCheckedDevParamsRef.current = true;

    const isDevEnv = process.env.NODE_ENV !== "production";
    if (!isDevEnv) return;

    const params = new URLSearchParams(window.location.search);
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
            calendarPreviousEdition,
            customEd,
            requestedStyleParam,
            1.0,
            false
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
        requestedStyleParam,
        1.0,
        false
      );
    }
  }, [
    isHydrated,
    calendarTargetEdition,
    calendarPreviousEdition,
    dispatchCommand,
  ]);

  // 2. Development-only keyboard shortcut (Shift + E) to toggle Dev Sculpture Studio locally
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

  // --- Celebration Experience, Guess Flow & Full Celebrate Again Replay Pipeline ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConceptOpen, setIsConceptOpen] = useState(false);
  const [isConcludingGracefully, setIsConcludingGracefully] = useState(false);
  const [replayCount, setReplayCount] = useState(0);
  const [lockedModalMilestone, setLockedModalMilestone] =
    useState<MilestoneIdentity | null>(null);
  const [lockedModalGuessRecord, setLockedModalGuessRecord] =
    useState<PersistedMilestoneGuessRecord | null>(null);

  const celebrateButtonRef = useRef<HTMLButtonElement>(null);
  const conceptButtonRef = useRef<HTMLButtonElement>(null);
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

  const handleIlluminateRing = useCallback(
    (target: "zed" | "nhic" | "both") => {
      if (isEvolutionActive || isGuessOverlayOpen || isModalOpen) return;
      cinematicAudio.unlock();
      cinematicAudio.playRingTouchChime(target, displayedEdition);
      ringGlowCounterRef.current += 1;
      setRingGlowCommand({
        id: ringGlowCounterRef.current,
        target,
      });
      setActiveGlowingName(target);
      if (wordmarkGlowTimerRef.current) {
        clearTimeout(wordmarkGlowTimerRef.current);
      }
      wordmarkGlowTimerRef.current = setTimeout(() => {
        setActiveGlowingName(null);
      }, 2100);
    },
    [isEvolutionActive, isGuessOverlayOpen, isModalOpen, displayedEdition]
  );

  /**
   * Launches the complete Celebrate Again experience (only after initial reveal):
   * 1. Does NOT reopen Guess the Color or re-randomize anything.
   * 2. Completely hides main HUD & modal cleanly.
   * 3. Smoothly rewinds the sculpture back to the EXACT previous month's material edition.
   * 4. Replays the full 6-phase continuous cinematic evolution -> exact current material.
   * 5. Reopens the celebration modal with the original persisted guessing result.
   */
  const startFullCelebrationReplay = useCallback(() => {
    if (!snapshot.isCelebrateUnlocked || isReplaySequenceRunning) return;
    cinematicAudio.unlock();

    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }

    setIsGuessOverlayOpen(false);
    setIsModalOpen(false);
    setIsConcludingGracefully(false);
    setIsReplaySequenceRunning(true);
    activeReplayMilestoneRef.current = snapshot.milestone;

    const targetEd = devOverrideEdition ?? calendarTargetEdition;
    const prevEd =
      calendarPreviousEdition.presetId === targetEd.presetId
        ? INITIAL_FALLBACK_EDITION
        : calendarPreviousEdition;

    dispatchCommand("replay-full", prevEd, targetEd, null, 1.0, true);
  }, [
    snapshot.isCelebrateUnlocked,
    snapshot.milestone,
    isReplaySequenceRunning,
    devOverrideEdition,
    calendarTargetEdition,
    calendarPreviousEdition,
    dispatchCommand,
  ]);

  /**
   * Commits the visitor's first-time guess (or discreet skip) and transitions seamlessly
   * straight from the dismissed Guess overlay into the uninterrupted forward evolution!
   * Never spoils the result early — the 3D evolution itself reveals the new material.
   */
  const commitGuessAndBeginEvolution = useCallback(
    (selectedOptionId: string | null) => {
      if (!snapshot.isCelebrateUnlocked) return;

      const targetEd = devOverrideEdition ?? calendarTargetEdition;
      const prevEd =
        calendarPreviousEdition.presetId === targetEd.presetId
          ? INITIAL_FALLBACK_EDITION
          : calendarPreviousEdition;

      const actualOptionId = targetEd.presetId || targetEd.id;
      const record: PersistedMilestoneGuessRecord = {
        milestoneKey: snapshot.milestone.key,
        revealed: true,
        status: selectedOptionId ? "guessed" : "skipped",
        selectedOptionId,
        actualOptionId,
        isCorrect: selectedOptionId ? selectedOptionId === actualOptionId : null,
        revealedAtEpochMs: Date.now(),
      };

      writeMilestoneGuessRecord(record);
      setGuessStorageVersion((v) => v + 1);
      setLockedModalGuessRecord(record);
      setIsGuessOverlayOpen(false);
      setIsConcludingGracefully(false);
      setIsReplaySequenceRunning(true);
      activeReplayMilestoneRef.current = snapshot.milestone;

      // Sculpture is already in `prevEd` (surprise concealed), so flow directly into
      // Phase 1 Awakening -> Phase 3 Impact & 3D Ripple -> Phase 5 Final Reveal -> Phase 6 Modal!
      dispatchCommand("evolve", prevEd, targetEd, null, 1.0, true);
    },
    [
      snapshot.isCelebrateUnlocked,
      snapshot.milestone,
      devOverrideEdition,
      calendarTargetEdition,
      calendarPreviousEdition,
      dispatchCommand,
    ]
  );

  const handleConfirmGuess = useCallback(
    (selectedOptionId: string) => {
      commitGuessAndBeginEvolution(selectedOptionId);
    },
    [commitGuessAndBeginEvolution]
  );

  const handleSkipGuess = useCallback(() => {
    commitGuessAndBeginEvolution(null);
  }, [commitGuessAndBeginEvolution]);

  const handleDismissGuessOverlay = useCallback(() => {
    setIsGuessOverlayOpen(false);
    restoreFocusAfterModal(snapshot.isCelebrateUnlocked);
  }, [restoreFocusAfterModal, snapshot.isCelebrateUnlocked]);

  const handleCelebrateButtonClick = useCallback(() => {
    if (!snapshot.isCelebrateUnlocked || isReplaySequenceRunning || isEvolutionActive) {
      return;
    }
    cinematicAudio.unlock();

    if (gracefulCloseTimerRef.current) {
      clearTimeout(gracefulCloseTimerRef.current);
      gracefulCloseTimerRef.current = null;
    }

    // First-time Celebrate on an active milestone -> present Guess the Color before revealing!
    if (!isCurrentMilestoneRevealed) {
      setIsGuessOverlayOpen(true);
      return;
    }

    // Subsequent clicks ("Celebrate Again") -> replay full rewind + evolution with original guess result!
    startFullCelebrationReplay();
  }, [
    snapshot.isCelebrateUnlocked,
    isReplaySequenceRunning,
    isEvolutionActive,
    isCurrentMilestoneRevealed,
    startFullCelebrationReplay,
  ]);

  const handleRevealReady = useCallback(
    (
      _commandId: number,
      _kind: SculptureSequenceCommand["kind"],
      openModalOnReveal: boolean
    ) => {
      if (!openModalOnReveal) return;

      if (!isCelebrateUnlockedRef.current) {
        activeReplayMilestoneRef.current = null;
        return;
      }

      const milestoneToShow =
        activeReplayMilestoneRef.current ?? snapshot.milestone;
      activeReplayMilestoneRef.current = null;

      const latestRecord =
        readMilestoneGuessRecord(milestoneToShow.key) ?? lockedModalGuessRecord;

      setLockedModalMilestone(milestoneToShow);
      setLockedModalGuessRecord(latestRecord);
      setIsConcludingGracefully(false);
      setReplayCount((c) => c + 1);
      setIsModalOpen(true);
    },
    [snapshot.milestone, lockedModalGuessRecord]
  );

  const handleSequenceComplete = useCallback(
    (_commandId: number, _kind: SculptureSequenceCommand["kind"]) => {
      setSequenceCommand(null);
      setIsEvolutionActive(false);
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

  // Close Guess overlay cleanly if midnight expiration passes while open
  useEffect(() => {
    if (isGuessOverlayOpen && !snapshot.isCelebrateUnlocked) {
      setIsGuessOverlayOpen(false);
    }
  }, [isGuessOverlayOpen, snapshot.isCelebrateUnlocked]);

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

  // Automatically close the Blueprint Concept view if a celebration/guess/evolution starts
  useEffect(() => {
    if (
      isConceptOpen &&
      (isGuessOverlayOpen || isEvolutionActive || isModalOpen)
    ) {
      setIsConceptOpen(false);
    }
  }, [isConceptOpen, isGuessOverlayOpen, isEvolutionActive, isModalOpen]);

  // Allow pressing Escape to glide smoothly back from Concept to the 2 Rings
  useEffect(() => {
    if (!isConceptOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsConceptOpen(false);
        requestAnimationFrame(() => conceptButtonRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isConceptOpen]);

  const handleOpenConcept = useCallback(() => {
    if (isEvolutionActive || isGuessOverlayOpen || isModalOpen) return;
    setIsConceptOpen(true);
  }, [isEvolutionActive, isGuessOverlayOpen, isModalOpen]);

  const handleBackToRings = useCallback(() => {
    setIsConceptOpen(false);
    requestAnimationFrame(() => conceptButtonRef.current?.focus());
  }, []);

  // Dev Studio Callbacks
  const handleDevTriggerEvolution = useCallback(
    (
      nextEd: SculptureEdition,
      styleOverride: EvolutionStyleId | null,
      playbackRate = 1.0
    ) => {
      cinematicAudio.unlock();
      const prev = displayedEdition;
      setDevOverrideEdition(nextEd);
      dispatchCommand("evolve", prev, nextEd, styleOverride, playbackRate, false);
    },
    [displayedEdition, dispatchCommand]
  );

  const handleDevTestFullReplay = useCallback(
    (playbackRate = 1.0) => {
      if (isReplaySequenceRunning) return;
      cinematicAudio.unlock();
      const targetEd = devOverrideEdition ?? calendarTargetEdition;
      const prevEd =
        calendarPreviousEdition.presetId === targetEd.presetId
          ? INITIAL_FALLBACK_EDITION
          : calendarPreviousEdition;
      setIsReplaySequenceRunning(true);
      activeReplayMilestoneRef.current = snapshot.milestone;
      dispatchCommand("replay-full", prevEd, targetEd, null, playbackRate, true);
    },
    [
      isReplaySequenceRunning,
      devOverrideEdition,
      calendarTargetEdition,
      calendarPreviousEdition,
      snapshot.milestone,
      dispatchCommand,
    ]
  );

  const handleDevResetMilestoneGuess = useCallback(() => {
    cinematicAudio.stopActiveSequence(0.1);
    clearMilestoneGuessRecord(snapshot.milestone.key);
    setGuessStorageVersion((v) => v + 1);
    setLockedModalGuessRecord(null);
    setIsModalOpen(false);
    setIsGuessOverlayOpen(false);
    setIsReplaySequenceRunning(false);
    setIsEvolutionActive(false);
    setDevOverrideEdition(null);
    dispatchCommand("snap", calendarPreviousEdition, calendarPreviousEdition);
  }, [snapshot.milestone.key, calendarPreviousEdition, dispatchCommand]);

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
    const liveEd =
      snapshot.mode === "celebration" && !isCurrentMilestoneRevealed
        ? calendarPreviousEdition
        : calendarTargetEdition;
    dispatchCommand("snap", liveEd, liveEd);
  }, [
    snapshot.mode,
    isCurrentMilestoneRevealed,
    calendarPreviousEdition,
    calendarTargetEdition,
    dispatchCommand,
  ]);

  // Complete Cinematic HUD Isolation:
  // Keeps the main interface cleanly concealed during the initial 3s sculpture entrance opening
  // (revealing once in Phase 4 at ~2.16s, NEVER replaying on modal close), as well as during
  // Guess the Color, ALL evolutions, and while the Celebration Modal is open.
  const isCinematicHudHidden =
    isCleanWallpaperMode ||
    !hasEntranceHudRevealed ||
    isGuessOverlayOpen ||
    isEvolutionActive ||
    isModalOpen;
  const [isHudVisibilityRemoved, setIsHudVisibilityRemoved] = useState(true);
  const [isHeroCoveredByConcept, setIsHeroCoveredByConcept] = useState(false);

  // Completely hide the underlying Hero WebGL layer once Concept finishes sliding into place
  // so mobile GPU compositors never bleed Hero frames through during Concept theme transitions.
  useEffect(() => {
    if (isConceptOpen) {
      const coverTimer = setTimeout(() => {
        setIsHeroCoveredByConcept(true);
      }, 860);
      return () => clearTimeout(coverTimer);
    }
    setIsHeroCoveredByConcept(false);
  }, [isConceptOpen]);

  useEffect(() => {
    if (isCinematicHudHidden) {
      if (!hasEntranceHudRevealed) {
        setIsHudVisibilityRemoved(true);
        return;
      }
      const hideTimer = setTimeout(() => {
        setIsHudVisibilityRemoved(true);
      }, 480);
      return () => clearTimeout(hideTimer);
    }
    setIsHudVisibilityRemoved(false);
  }, [isCinematicHudHidden, hasEntranceHudRevealed]);

  const isCelebration = snapshot.mode === "celebration";
  const modalMilestone = lockedModalMilestone ?? snapshot.milestone;
  const modalCountdown = isCelebration ? snapshot.countdown : ZERO_COUNTDOWN;
  const modalEdition = devOverrideEdition ?? calendarTargetEdition;
  const modalGuessRecord = lockedModalGuessRecord ?? activeGuessRecord;

  // Normal-day watch-dial signature & exact Manila Days Together (strictly omitted on Celebration Day)
  const daysTogether = useMemo(
    () =>
      isHydrated
        ? computeDaysTogether(snapshot.zonedNow, MILESTONE_CONFIG)
        : null,
    [isHydrated, snapshot.zonedNow]
  );
  const sinceDateLabel = useMemo(
    () => formatStartDateShortUpper(MILESTONE_CONFIG),
    []
  );
  const normalEditionEngraving = useMemo(() => {
    if (!isHydrated || isCelebration) return null;
    const edMonth = getMonthName(snapshot.activeEdition.month).toUpperCase();
    const edLabel = displayedEdition.swatchLabel.toUpperCase();
    return edMonth ? `${edMonth} EDITION  ·  ${edLabel}` : edLabel;
  }, [isHydrated, isCelebration, snapshot.activeEdition.month, displayedEdition.swatchLabel]);

  return (
    <div
      data-theme={theme}
      data-mode={snapshot.mode}
      data-milestone={snapshot.milestone.kind}
      className="relative w-full h-dvh overflow-hidden bg-[var(--surface-void)] transition-colors duration-500"
    >
      {/* Interactive Full-Viewport 3D Kinetic Timepiece Hero (locked 100dvh, zero manual page scroll) */}
      <section
        aria-hidden={isConceptOpen}
        className={`scene-backdrop absolute inset-0 h-full w-full flex flex-col overflow-hidden select-none will-change-[transform,opacity] ${
          isConceptOpen ? "pointer-events-none" : "pointer-events-auto"
        }`}
        style={{
          transitionProperty: "transform, opacity",
          transitionDuration: "860ms, 700ms",
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          transform: isConceptOpen
            ? "translate3d(0, -8%, 0) scale(0.965)"
            : "translate3d(0, 0, 0) scale(1)",
          opacity: isConceptOpen ? 0 : 1,
          visibility: isHeroCoveredByConcept ? "hidden" : "visible",
        }}
      >
      {/* Interactive Full-Viewport 3D Kinetic Sculpture (mounts post-hydration so Frame 0 opens on exact authoritative edition) */}
      {isHydrated ? (
        <IntertwinedRingsScene
          mode={snapshot.mode}
          theme={theme}
          activeEdition={displayedEdition}
          sequenceCommand={sequenceCommand}
          ringGlowCommand={ringGlowCommand}
          isCelebratingModalOpen={isModalOpen || isGuessOverlayOpen}
          onEntranceHudReady={handleEntranceHudReady}
          onRevealReady={handleRevealReady}
          onSequenceComplete={handleSequenceComplete}
        />
      ) : null}

      {/* Minimalist Upper-Left Interactive Wordmark (NHIC -> Inner Ring, ZED -> Outer Ring, & -> both) */}
      <header className="pointer-events-none relative z-10 w-full pl-[max(1.75rem,env(safe-area-inset-left))] pr-[max(1.75rem,env(safe-area-inset-right))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:pl-[max(3rem,env(safe-area-inset-left))] sm:pr-[max(3rem,env(safe-area-inset-right))] sm:pt-[max(2.25rem,env(safe-area-inset-top))] flex items-center justify-between">
        <h1
          ref={wordmarkRef}
          tabIndex={-1}
          aria-hidden={isCinematicHudHidden}
          className={`${
            isCinematicHudHidden ? "pointer-events-none" : "pointer-events-auto"
          } inline-flex items-center text-xs sm:text-[13px] font-medium uppercase tracking-[0.28em] text-[var(--text-primary)]/90 outline-none will-change-[opacity,transform,filter]`}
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
          <button
            type="button"
            disabled={isCinematicHudHidden}
            tabIndex={isCinematicHudHidden ? -1 : 0}
            aria-label="Illuminate NHIC inner ring"
            onClick={() => handleIlluminateRing("nhic")}
            className="py-2 -my-2 pr-1.5 uppercase tracking-[0.28em] transition-all duration-500 cursor-pointer hover:text-[var(--text-primary)] rounded-sm"
            style={{
              color:
                activeGlowingName === "nhic" || activeGlowingName === "both"
                  ? theme === "light"
                    ? "#14171C"
                    : "#FFFFFF"
                  : undefined,
              textShadow:
                activeGlowingName === "nhic" || activeGlowingName === "both"
                  ? theme === "light"
                    ? `0 0 12px ${displayedEdition.evolutionEdgeColor}75`
                    : `0 0 14px ${displayedEdition.evolutionEdgeColor}B3`
                  : "none",
            }}
          >
            NHIC
          </button>
          <button
            type="button"
            disabled={isCinematicHudHidden}
            tabIndex={isCinematicHudHidden ? -1 : 0}
            aria-label="Illuminate both rings"
            onClick={() => handleIlluminateRing("both")}
            className="py-2 -my-2 px-1 uppercase tracking-[0.28em] text-[var(--text-primary)]/68 hover:text-[var(--text-primary)] transition-all duration-500 cursor-pointer rounded-sm"
            style={{
              color:
                activeGlowingName === "both"
                  ? theme === "light"
                    ? "#14171C"
                    : "#FFFFFF"
                  : undefined,
              textShadow:
                activeGlowingName === "both"
                  ? theme === "light"
                    ? `0 0 12px ${displayedEdition.evolutionEdgeColor}75`
                    : `0 0 14px ${displayedEdition.evolutionEdgeColor}B3`
                  : "none",
            }}
          >
            &amp;
          </button>
          <button
            type="button"
            disabled={isCinematicHudHidden}
            tabIndex={isCinematicHudHidden ? -1 : 0}
            aria-label="Illuminate ZED outer ring"
            onClick={() => handleIlluminateRing("zed")}
            className="py-2 -my-2 pl-1.5 uppercase tracking-[0.28em] transition-all duration-500 cursor-pointer hover:text-[var(--text-primary)] rounded-sm"
            style={{
              color:
                activeGlowingName === "zed" || activeGlowingName === "both"
                  ? theme === "light"
                    ? "#14171C"
                    : "#FFFFFF"
                  : undefined,
              textShadow:
                activeGlowingName === "zed" || activeGlowingName === "both"
                  ? theme === "light"
                    ? `0 0 12px ${displayedEdition.evolutionEdgeColor}75`
                    : `0 0 14px ${displayedEdition.evolutionEdgeColor}B3`
                  : "none",
            }}
          >
            ZED
          </button>
        </h1>

        <div
          className={`${
            hasEntranceHudRevealed && !isCleanWallpaperMode
              ? "pointer-events-auto"
              : "pointer-events-none"
          } flex items-center gap-0.5 -mr-2.5 transition-opacity duration-500`}
          style={{
            opacity: hasEntranceHudRevealed && !isCleanWallpaperMode ? 1 : 0,
            visibility: isCleanWallpaperMode ? "hidden" : "visible",
          }}
        >
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-pressed={theme === "light"}
            aria-label={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
            title={theme === "light" ? "Dark mode" : "Light mode"}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[var(--text-muted)]/70 hover:text-[var(--text-primary)] transition-colors duration-300 cursor-pointer"
          >
            {theme === "light" ? (
              <Moon size={16} weight="light" aria-hidden="true" />
            ) : (
              <Sun size={16} weight="light" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-pressed={isAudioMuted}
            aria-label={isAudioMuted ? "Unmute sound" : "Mute sound"}
            title={isAudioMuted ? "Unmute sound" : "Mute sound"}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[var(--text-muted)]/70 hover:text-[var(--text-primary)] transition-colors duration-300 cursor-pointer"
          >
            {isAudioMuted ? (
              <SpeakerSlash size={16} weight="light" aria-hidden="true" />
            ) : (
              <SpeakerHigh size={16} weight="light" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Centered Floating Countdown & Translucent Celebrate CTA — 100% Hidden During Guess/Evolution/Celebration */}
      <main
        aria-hidden={isCinematicHudHidden}
        className={`pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-center px-[max(1.5rem,env(safe-area-inset-left))] pb-6 sm:pb-12 md:pb-16 transition-opacity duration-500 ${
          !isHydrated ? "opacity-0" : "opacity-100"
        }`}
        style={{
          visibility: isHudVisibilityRemoved ? "hidden" : "visible",
        }}
      >
        <div
          className={`flex flex-col items-center ${
            snapshot.isCelebrateUnlocked ? "mt-2 sm:mt-6 md:mt-8" : "mt-0"
          }`}
        >
          <CountdownReadout
            mode={snapshot.mode}
            milestone={snapshot.milestone}
            countdown={snapshot.countdown}
            daysTogether={daysTogether}
            sinceDateLabel={sinceDateLabel}
            editionEngraving={normalEditionEngraving}
            isHidden={isCinematicHudHidden}
          />

          {/* Pure Clean Normal Mode: Celebrate CTA appears strictly when unlocked on Celebration Day */}
          {snapshot.isCelebrateUnlocked ? (
            <div
              className={`${
                isCinematicHudHidden || isReplaySequenceRunning
                  ? "pointer-events-none"
                  : "pointer-events-auto"
              } mt-5 sm:mt-9 md:mt-12 will-change-[opacity,transform,filter]`}
              style={{
                transitionProperty: "opacity, transform, filter",
                transitionDuration: isCinematicHudHidden ? "360ms" : "700ms",
                transitionDelay: isCinematicHudHidden ? "130ms" : "430ms",
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                opacity: isCinematicHudHidden || isMidnightBtnEntering ? 0 : 1,
                transform:
                  isCinematicHudHidden || isMidnightBtnEntering
                    ? "translateY(12px) scale(0.96)"
                    : "translateY(0px) scale(1)",
                filter:
                  isCinematicHudHidden || isMidnightBtnEntering
                    ? "blur(7px)"
                    : "blur(0px)",
              }}
            >
              <CelebrateCrownButton
                ref={celebrateButtonRef}
                isUnlocked={snapshot.isCelebrateUnlocked}
                isSequenceBusy={isReplaySequenceRunning || isEvolutionActive}
                isHidden={isCinematicHudHidden}
                hasPlayedThisSession={isCurrentMilestoneRevealed}
                onActivate={handleCelebrateButtonClick}
              />
            </div>
          ) : null}
        </div>
      </main>

      {/* Whisper-Subtle Button Trigger for the Full-Screen Blueprint Concept Sheet */}
      <div
        aria-hidden={isCinematicHudHidden || isConceptOpen}
        className={`${
          isCinematicHudHidden || isConceptOpen
            ? "pointer-events-none"
            : "pointer-events-auto"
        } relative z-10 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex justify-center transition-all duration-500`}
        style={{
          opacity: isCinematicHudHidden ? 0 : 1,
          visibility: isHudVisibilityRemoved ? "hidden" : "visible",
        }}
      >
        <button
          ref={conceptButtonRef}
          type="button"
          onClick={handleOpenConcept}
          aria-expanded={isConceptOpen}
          aria-controls="concept-blueprint"
          tabIndex={isCinematicHudHidden || isConceptOpen ? -1 : 0}
          aria-label="Open Sculpture Blueprint Concept"
          className="group inline-flex flex-col items-center gap-1 min-h-[44px] px-5 justify-center text-[9.5px] font-light uppercase tracking-[0.28em] text-[var(--text-muted)]/60 hover:text-[var(--text-primary)]/95 transition-colors duration-300 cursor-pointer"
        >
          <span>Concept</span>
          <CaretDown
            size={12}
            weight="light"
            aria-hidden="true"
            className="transition-transform duration-300 group-hover:translate-y-0.5"
          />
        </button>
      </div>
      </section>

      {/* Full-Screen Blueprint Concept Sheet — Slides smoothly up via Concept button (zero manual scroll) */}
      <SculptureBlueprintSection
        isOpen={isConceptOpen}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onBackToRings={handleBackToRings}
      />

      {/* Luxury Guess the Color Experience (First reveal only, conceals upcoming edition) */}
      <GuessColorOverlay
        isOpen={isGuessOverlayOpen}
        theme={theme}
        milestoneDateLabel={snapshot.milestone.formattedDateUpper}
        options={guessOptions}
        config={GUESS_COLOR_CONFIG}
        onConfirmGuess={handleConfirmGuess}
        onSkipGuess={handleSkipGuess}
        onDismiss={handleDismissGuessOverlay}
      />

      {/* Development-Only Preview Studio (Never rendered in production or normal view) */}
      {process.env.NODE_ENV !== "production" && isDevStudioOpen ? (
        <DevEditionStudio
          activeEdition={displayedEdition}
          isBusy={isReplaySequenceRunning}
          onTriggerEvolution={handleDevTriggerEvolution}
          onTestFullReplay={handleDevTestFullReplay}
          onResetMilestoneGuess={handleDevResetMilestoneGuess}
          onSnapEdition={handleDevSnapEdition}
          onResetToLiveCalendar={handleDevResetLive}
          onCloseStudio={() => setIsDevStudioOpen(false)}
        />
      ) : null}

      {/* Modular Celebration Experience synchronized dynamically to the evolved 3D sculpture edition */}
      <CelebrationModal
        isOpen={isModalOpen}
        theme={theme}
        milestone={modalMilestone}
        activeEdition={modalEdition}
        guessRecord={modalGuessRecord}
        remainingCountdown={modalCountdown}
        isConcludingGracefully={isConcludingGracefully}
        replayCount={replayCount}
        onReplay={startFullCelebrationReplay}
        onClose={handleCloseCelebration}
      />
    </div>
  );
}
