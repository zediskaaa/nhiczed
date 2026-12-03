import type { ComponentType } from "react";
import type {
  BrokenDownDuration,
  MilestoneIdentity,
  MilestoneKind,
} from "@/lib/timepiece-engine";

export interface CelebrationExperienceProps {
  /** Resolved milestone metadata (Monthsary or October 3 Annual Anniversary). */
  milestone: MilestoneIdentity;
  /** Live remaining time in the current celebration window (HH:MM:SS). */
  remainingCountdown: BrokenDownDuration;
  /** True when 12:00 AM on the 4th strikes while the modal is open, triggering a poised curtain call. */
  isConcludingGracefully: boolean;
  /** Increments each time the visitor replays the celebration animation. */
  replayCount: number;
  /** Re-triggers the celebration choreography from its opening movement. */
  onReplay: () => void;
  /** Closes the celebration experience and returns focus to the timepiece dial. */
  onClose: () => void;
}

export interface CelebrationModuleMatch {
  /** Optional four-digit year filter (e.g., 2027) for a bespoke one-off celebration. */
  year?: number;
  /** Optional month filter (1-12) for a month-specific celebration override. */
  month?: number;
  /** Optional ordinal milestone number (e.g., 12 for 12th Monthsary or 5 for 5th Anniversary). */
  ordinalCount?: number;
}

export interface CelebrationModuleDefinition {
  /** Unique registry identifier. */
  id: string;
  /** Target milestone family ('anniversary' for October 3, 'monthsary' for monthly 3rds). */
  kind: MilestoneKind;
  /** Optional specificity criteria; omit on fallback default modules. */
  match?: CelebrationModuleMatch;
  /** Engraved movement title displayed in the modal header. */
  calibreMovementName: string;
  /** Independent React component rendering the celebration animation & experience. */
  Component: ComponentType<CelebrationExperienceProps>;
}
