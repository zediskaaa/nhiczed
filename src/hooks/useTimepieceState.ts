"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MILESTONE_CONFIG,
  type MilestoneSiteConfig,
} from "@/config/milestone.config";
import {
  evaluateTimepieceState,
  zonedWallClockToEpochMs,
  type TimepieceSnapshot,
} from "@/lib/timepiece-engine";

const MAX_TIMEOUT_MS = 2_147_483_647;

export interface SimulationPresetInfo {
  isSimulated: boolean;
  label: string | null;
}

/**
 * Parses an optional URL query preset (`?simulate=...`) for calibration verification
 * while keeping normal visitors strictly locked to real `Date.now()`.
 */
function resolveSimulationOffsetMs(
  search: string,
  config: MilestoneSiteConfig
): { offsetMs: number; label: string | null } {
  if (!search) return { offsetMs: 0, label: null };
  const params = new URLSearchParams(search);
  const raw = params.get("simulate");
  if (!raw) return { offsetMs: 0, label: null };

  const realNow = Date.now();
  let targetEpochMs: number | null = null;
  let label: string | null = null;

  switch (raw) {
    case "normal":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2026, month: 11, day: 18, hour: 20, minute: 30, second: 0 },
        config.timezone
      );
      label = "Simulated: Ordinary Day (Nov 18 · Normal Mode)";
      break;
    case "pre-monthsary":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2026, month: 11, day: 2, hour: 23, minute: 59, second: 55 },
        config.timezone
      );
      label = "Simulated: 5s Before Monthsary Midnight";
      break;
    case "monthsary":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2026, month: 11, day: 3, hour: 0, minute: 0, second: 0 },
        config.timezone
      );
      label = "Simulated: Monthsary Day Midnight (Nov 3 · 12:00 AM)";
      break;
    case "pre-anniversary":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2026, month: 10, day: 2, hour: 23, minute: 59, second: 55 },
        config.timezone
      );
      label = "Simulated: 5s Before Anniversary Midnight (Oct 2 · 11:59:55 PM)";
      break;
    case "anniversary":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2027, month: 10, day: 3, hour: 0, minute: 0, second: 0 },
        config.timezone
      );
      label = "Simulated: October 3, 2027 · 2nd Anniversary";
      break;
    case "jan2027":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2027, month: 1, day: 3, hour: 10, minute: 0, second: 0 },
        config.timezone
      );
      label = "Simulated: January 3, 2027 · 15th Monthsary";
      break;
    case "feb2027":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2027, month: 2, day: 3, hour: 10, minute: 0, second: 0 },
        config.timezone
      );
      label = "Simulated: February 3, 2027 · 16th Monthsary";
      break;
    case "pre-end":
      targetEpochMs = zonedWallClockToEpochMs(
        { year: 2026, month: 10, day: 3, hour: 23, minute: 59, second: 53 },
        config.timezone
      );
      label = "Simulated: 7s Before Oct 4 Midnight Expiration";
      break;
    default: {
      const parsedDate = Date.parse(raw);
      if (!Number.isNaN(parsedDate)) {
        targetEpochMs = parsedDate;
        label = `Simulated Timestamp: ${raw}`;
      }
      break;
    }
  }

  if (targetEpochMs === null) {
    return { offsetMs: 0, label: null };
  }

  return {
    offsetMs: targetEpochMs - realNow,
    label,
  };
}

export interface UseTimepieceResult {
  snapshot: TimepieceSnapshot;
  isHydrated: boolean;
  isModeTransitioning: boolean;
  simulation: SimulationPresetInfo;
}

// Deterministic initial epoch used strictly prior to client hydration so SSR HTML and initial client pass match 100%
const DETERMINISTIC_SSR_EPOCH_MS = 0;

export function useTimepieceState(
  config: MilestoneSiteConfig = MILESTONE_CONFIG
): UseTimepieceResult {
  const offsetRef = useRef<number>(0);
  const [simulation, setSimulation] = useState<SimulationPresetInfo>({
    isSimulated: false,
    label: null,
  });
  const [isHydrated, setIsHydrated] = useState(false);
  const [isModeTransitioning, setIsModeTransitioning] = useState(false);
  const [snapshot, setSnapshot] = useState<TimepieceSnapshot>(() =>
    evaluateTimepieceState(DETERMINISTIC_SSR_EPOCH_MS, config)
  );

  const prevModeRef = useRef(snapshot.mode);
  const transitionClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const syncFromClock = useCallback(() => {
    const authoritativeNow = Date.now() + offsetRef.current;
    const nextSnapshot = evaluateTimepieceState(authoritativeNow, config);

    if (prevModeRef.current !== nextSnapshot.mode) {
      prevModeRef.current = nextSnapshot.mode;
      setIsModeTransitioning(true);
      if (transitionClearTimerRef.current) {
        clearTimeout(transitionClearTimerRef.current);
      }
      transitionClearTimerRef.current = setTimeout(() => {
        setIsModeTransitioning(false);
      }, config.visualBehavior.modeTransitionDurationMs + 250);
    }

    setSnapshot(nextSnapshot);
    return nextSnapshot;
  }, [config]);

  useEffect(() => {
    const resolved = resolveSimulationOffsetMs(window.location.search, config);
    offsetRef.current = resolved.offsetMs;
    setSimulation({
      isSimulated: resolved.label !== null,
      label: resolved.label,
    });

    const initial = evaluateTimepieceState(
      Date.now() + resolved.offsetMs,
      config
    );
    prevModeRef.current = initial.mode;
    setSnapshot(initial);
    setIsHydrated(true);

    let tickTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextWakeup = (current: TimepieceSnapshot) => {
      if (tickTimeoutId) {
        clearTimeout(tickTimeoutId);
      }
      const nowWithOffset = Date.now() + offsetRef.current;
      const msUntilNextSecond = Math.max(16, 1000 - (nowWithOffset % 1000));
      const msUntilTransition = Math.max(
        0,
        current.nextTransitionEpochMs - nowWithOffset
      );
      const nextDelay = Math.min(
        MAX_TIMEOUT_MS,
        msUntilTransition > 0
          ? Math.min(msUntilNextSecond, msUntilTransition + 2)
          : msUntilNextSecond
      );

      tickTimeoutId = setTimeout(() => {
        const updated = syncFromClock();
        scheduleNextWakeup(updated);
      }, nextDelay);
    };

    scheduleNextWakeup(initial);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      const updated = syncFromClock();
      scheduleNextWakeup(updated);
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("pageshow", handleVisibilityOrFocus);

    return () => {
      if (tickTimeoutId) clearTimeout(tickTimeoutId);
      if (transitionClearTimerRef.current) {
        clearTimeout(transitionClearTimerRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("pageshow", handleVisibilityOrFocus);
    };
  }, [config, syncFromClock]);

  return {
    snapshot,
    isHydrated,
    isModeTransitioning,
    simulation,
  };
}
