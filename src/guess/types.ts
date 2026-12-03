export interface GuessSwatchOption {
  /** Underlying curated material preset identifier (e.g. "emerald-chrome"). */
  optionId: string;
  /** Accessible descriptive name for screen readers & keyboard navigation. */
  accessibleName: string;
  /** Concise luxury material label (e.g. "Emerald Chrome", "Sapphire"). */
  shortLabel: string;
  /** Material family classification. */
  family: string;
  primaryHex: string;
  secondaryHex: string;
  sheenHex: string;
  edgeHex: string;
  glowHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  iridescence: number;
}

export type MilestoneGuessStatus = "guessed" | "skipped";

export interface PersistedMilestoneGuessRecord {
  /** Authoritative milestone key, e.g. "2026-12". */
  milestoneKey: string;
  /** True once the visitor has committed or skipped the guess and unveiled this milestone. */
  revealed: boolean;
  /** Whether the visitor submitted a guess or skipped directly to evolution. */
  status: MilestoneGuessStatus;
  /** Underlying presetId selected by the visitor, or null if skipped. */
  selectedOptionId: string | null;
  /** Underlying presetId of the actual revealed monthly material. */
  actualOptionId: string;
  /** Whether the guess matched the actual edition, or null if skipped. */
  isCorrect: boolean | null;
  /** Unix timestamp when the reveal occurred. */
  revealedAtEpochMs: number;
}

export interface GuessColorCopyConfig {
  heading: string;
  instruction: string;
  confirmLabel: string;
  skipLabel: string;
  correctAck: string;
  incorrectAck: string;
}

export interface GuessColorConfig {
  /** Number of selectable circular color swatches presented before evolution (default: 6). */
  choiceCount: number;
  /** Minimum perceptual CIELAB ΔE separation between every pair of displayed swatches. */
  minOptionDeltaE: number;
  /** Stable deterministic seed salt for option generation & Fisher-Yates positioning. */
  seedSalt: string;
  /** Allow previously used editions as believable decoys to prevent elimination guessing. */
  includePreviouslyUsedAsDecoys: boolean;
  /** Concise luxury UI copy strings. */
  copy: GuessColorCopyConfig;
}
