import type { PersistedMilestoneGuessRecord } from "@/guess/types";

const GUESS_STORAGE_PREFIX = "nhiczed:v1:milestone-guess:";

function buildKey(milestoneKey: string): string {
  return `${GUESS_STORAGE_PREFIX}${milestoneKey}`;
}

export function readMilestoneGuessRecord(
  milestoneKey: string
): PersistedMilestoneGuessRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(buildKey(milestoneKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedMilestoneGuessRecord>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      parsed.milestoneKey !== milestoneKey ||
      typeof parsed.revealed !== "boolean" ||
      (parsed.status !== "guessed" && parsed.status !== "skipped") ||
      typeof parsed.actualOptionId !== "string"
    ) {
      return null;
    }
    return {
      milestoneKey: parsed.milestoneKey,
      revealed: parsed.revealed,
      status: parsed.status,
      selectedOptionId:
        typeof parsed.selectedOptionId === "string"
          ? parsed.selectedOptionId
          : null,
      actualOptionId: parsed.actualOptionId,
      isCorrect:
        typeof parsed.isCorrect === "boolean" ? parsed.isCorrect : null,
      revealedAtEpochMs:
        typeof parsed.revealedAtEpochMs === "number"
          ? parsed.revealedAtEpochMs
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeMilestoneGuessRecord(
  record: PersistedMilestoneGuessRecord
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      buildKey(record.milestoneKey),
      JSON.stringify(record)
    );
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function clearMilestoneGuessRecord(milestoneKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(buildKey(milestoneKey));
  } catch {
    // Ignore
  }
}
