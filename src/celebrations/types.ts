import type { ComponentType } from "react";
import type { SculptureEdition } from "@/editions/types";
import type { PersistedMilestoneGuessRecord } from "@/guess/types";
import type {
  BrokenDownDuration,
  MilestoneIdentity,
  MilestoneKind,
} from "@/lib/timepiece-engine";

export interface CelebrationExperienceProps {
  /** Active UI appearance mode ("dark" obsidian or "light" alabaster porcelain). */
  uiTheme?: "dark" | "light";
  /** Resolved milestone metadata (Monthsary or October 3 Annual Anniversary). */
  milestone: MilestoneIdentity;
  /** Current active evolved 3D sculpture edition — single source of truth for dynamic UI theming. */
  activeEdition: SculptureEdition;
  /** Persisted Guess the Color outcome for the active milestone (null if not guessed or skipped). */
  guessRecord?: PersistedMilestoneGuessRecord | null;
  /** Live remaining time in the current celebration window (HH:MM:SS). */
  remainingCountdown: BrokenDownDuration;
  /** True when 12:00 AM on the 4th strikes while the modal is open, triggering a poised curtain call. */
  isConcludingGracefully: boolean;
  /** Increments each time the visitor replays the celebration experience. */
  replayCount: number;
  /** Triggers the complete reverse-rewind + evolution + celebration replay. */
  onReplay: () => void;
  /** Smoothly dismisses the celebration experience and restores interaction with the 3D sculpture. */
  onClose: () => void;
}

export interface CelebrationModuleMatch {
  year?: number;
  month?: number;
  ordinalCount?: number;
}

export interface CelebrationModuleDefinition {
  id: string;
  kind: MilestoneKind;
  match?: CelebrationModuleMatch;
  calibreMovementName: string;
  Component: ComponentType<CelebrationExperienceProps>;
}
