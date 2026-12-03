import type { GuessColorConfig } from "@/guess/types";

/**
 * Modular Guess the Color Configuration
 * ----------------------------------------------------------------------------
 * Customize swatch count, perceptual separation, randomization salt, and copy
 * cleanly here without touching the core countdown or 3D physics systems.
 */
export const GUESS_COLOR_CONFIG: GuessColorConfig = {
  choiceCount: 6,
  minOptionDeltaE: 21,
  seedSalt: "nhiczed-guess-sovereign-v1",
  includePreviouslyUsedAsDecoys: true,
  copy: {
    heading: "Guess the Color",
    instruction: "Which color comes next?",
    confirmLabel: "Confirm & Reveal",
    skipLabel: "Skip guessing",
    correctAck: "Perfect Guess.",
    incorrectAck: "Not this time.",
  },
};
