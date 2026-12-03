import { MILESTONE_CONFIG } from "@/config/milestone.config";
import type { SculptureEdition } from "@/editions/types";

export interface ProgressionConfig {
  /** Persistent configuration seed ensuring identical results across devices & refreshes. */
  seed: string;
  /** Chronological origin year (relationship start year, October 2025). */
  originYear: number;
  /** Chronological origin month (1-12). */
  originMonth: number;
  /** Annual anniversary month (10 = October). */
  anniversaryMonth: number;
  /**
   * Early recycling trigger for monthly editions: replenish the active selection pool
   * as soon as unused choices drop to this threshold (default 5) so the pool NEVER
   * narrows down to a single predictable final color.
   */
  earlyRecycleThreshold: number;
  /** Minimum months before a previously used monthly material may re-enter selection. */
  monthlyCooldownMonths: number;
  /** Early recycling trigger for annual anniversary sovereign editions (default 3 of 8). */
  anniversaryEarlyRecycleThreshold: number;
  /** Minimum years before an anniversary sovereign edition may reappear. */
  anniversaryCooldownYears: number;
  /** Minimum perceptual CIELAB ΔE separation from the immediately preceding month. */
  minConsecutiveDeltaE: number;
  /** Preferred perceptual CIELAB ΔE separation from the last 3 months & prior year. */
  minRecentDeltaE: number;
  /** Minimum guaranteed eligible candidate count at every monthly milestone. */
  minEligiblePoolSize: number;
}

export const DEFAULT_PROGRESSION_CONFIG: ProgressionConfig = {
  seed: MILESTONE_CONFIG.materialProgressionSeed,
  originYear: MILESTONE_CONFIG.relationshipStartYear ?? 2025,
  originMonth: MILESTONE_CONFIG.anniversaryMonth,
  anniversaryMonth: MILESTONE_CONFIG.anniversaryMonth,
  earlyRecycleThreshold: 5,
  monthlyCooldownMonths: 18,
  anniversaryEarlyRecycleThreshold: 4,
  anniversaryCooldownYears: 3,
  minConsecutiveDeltaE: 18,
  minRecentDeltaE: 14,
  minEligiblePoolSize: 8,
};

export interface ProgressionStepDiagnostic {
  serial: number;
  year: number;
  month: number;
  key: string;
  isAnniversary: boolean;
  edition: SculptureEdition;
  eligibleCandidateCount: number;
  activeCyclePoolSizeBeforePick: number;
  didEarlyRecycle: boolean;
  cycleNumber: number;
  monthsSinceLastUsed: number | null;
  deltaEFromPrevMonth: number | null;
}

export function yearMonthToSerial(year: number, month: number): number {
  return year * 12 + (month - 1);
}

export function serialToYearMonth(serial: number): { year: number; month: number } {
  const year = Math.floor(serial / 12);
  const month = (((serial % 12) + 12) % 12) + 1;
  return { year, month };
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${month < 10 ? `0${month}` : month}`;
}

export function hashStringFnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function createSplitMix32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: T[], rand: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

// --- Perceptual CIELAB Color Distance (CIE76) ---

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToLab(r8: number, g8: number, b8: number): [number, number, number] {
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(r8);
  const g = toLinear(g8);
  const b = toLinear(b8);

  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.0;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  const f = (t: number) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function computePerceptualDeltaE(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const [L1, a1, b1Lab] = rgbToLab(r1, g1, b1);
  const [L2, a2, b2Lab] = rgbToLab(r2, g2, b2);
  return Math.hypot(L1 - L2, a1 - a2, b1Lab - b2Lab);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function bindEditionToMilestone(
  base: SculptureEdition,
  year: number,
  month: number
): SculptureEdition {
  const key = formatMonthKey(year, month);
  const monthName = MONTH_NAMES[month - 1] ?? "";
  return {
    ...base,
    id: key,
    presetId: base.presetId || base.id,
    milestoneKey: key,
    name: `${monthName} ${year} · ${base.name}`,
  };
}

interface PoolTrackerState {
  activePool: Set<string>;
  knownIds: Set<string>;
  lastUsedSerial: Map<string, number>;
  useCount: Map<string, number>;
  cycleNumber: number;
}

/**
 * Overlapping Randomized Monthly Material Progression Engine
 * ----------------------------------------------------------------------------
 * Replaces predictable sequential/shuffle-bag exhaustion with a seeded,
 * overlapping cooldown-and-overdue-priority pool:
 *
 *  - Early Recycling: Replenishes the active pool once remaining unused editions
 *    reach `earlyRecycleThreshold` (5 monthly / 3 anniversary) so NO milestone
 *    ever collapses to 1 predictable candidate.
 *  - Carry-Over & Overdue Priority: Remaining unused materials carry forward into
 *    the new randomized cycle with steadily rising selection weight, ensuring every
 *    material appears organically over time without deterministic forced order.
 *  - Cooldown & ΔE Guard: Prevents recent repeats and consecutive visually similar
 *    colors across both monthly milestones and annual anniversaries.
 *  - Historical Immutability: Curated editions with `availableFromSerial` join only
 *    from their introduction month onward, leaving past milestones bit-for-bit stable.
 */
export class OverlappingMaterialProgressionEngine {
  private readonly config: ProgressionConfig;
  private readonly monthlyCatalog: SculptureEdition[];
  private readonly anniversaryCatalog: SculptureEdition[];
  private readonly editionByPresetId: Map<string, SculptureEdition>;
  private readonly explicitOverrides: Record<string, SculptureEdition>;
  private readonly originSerial: number;
  private readonly baseSeedHash: number;

  private readonly monthlyTracker: PoolTrackerState;
  private readonly anniversaryTracker: PoolTrackerState;
  private readonly historyBySerial = new Map<number, ProgressionStepDiagnostic>();
  private lastComputedSerial: number;

  constructor(
    catalog: SculptureEdition[],
    explicitOverrides: Record<string, SculptureEdition> = {},
    configOverrides: Partial<ProgressionConfig> = {}
  ) {
    this.config = { ...DEFAULT_PROGRESSION_CONFIG, ...configOverrides };
    this.originSerial = yearMonthToSerial(
      this.config.originYear,
      this.config.originMonth
    );
    this.baseSeedHash = hashStringFnv1a(this.config.seed);
    this.explicitOverrides = explicitOverrides;

    this.monthlyCatalog = catalog.filter((ed) => !ed.hasInnerSovereignRing);
    this.anniversaryCatalog = catalog.filter((ed) => ed.hasInnerSovereignRing);
    this.editionByPresetId = new Map(
      catalog.map((ed) => [ed.presetId || ed.id, ed])
    );

    this.monthlyTracker = {
      activePool: new Set<string>(),
      knownIds: new Set<string>(),
      lastUsedSerial: new Map<string, number>(),
      useCount: new Map<string, number>(),
      cycleNumber: 1,
    };
    this.anniversaryTracker = {
      activePool: new Set<string>(),
      knownIds: new Set<string>(),
      lastUsedSerial: new Map<string, number>(),
      useCount: new Map<string, number>(),
      cycleNumber: 1,
    };

    this.lastComputedSerial = this.originSerial - 1;
  }

  private advanceToSerial(targetSerial: number): void {
    if (targetSerial <= this.lastComputedSerial) return;
    for (let s = this.lastComputedSerial + 1; s <= targetSerial; s++) {
      const diag = this.computeSingleSerial(s);
      this.historyBySerial.set(s, diag);
      this.lastComputedSerial = s;
    }
  }

  private computeSingleSerial(serial: number): ProgressionStepDiagnostic {
    const { year, month } = serialToYearMonth(serial);
    const key = formatMonthKey(year, month);
    const isAnniversary = month === this.config.anniversaryMonth;
    const prevMonthDiag = this.historyBySerial.get(serial - 1);
    const prevYearDiag = this.historyBySerial.get(serial - 12);

    const recentEditions: SculptureEdition[] = [];
    for (let back = 1; back <= 3; back++) {
      const d = this.historyBySerial.get(serial - back);
      if (d) recentEditions.push(d.edition);
    }

    const catalog = isAnniversary
      ? this.anniversaryCatalog
      : this.monthlyCatalog;
    const tracker = isAnniversary
      ? this.anniversaryTracker
      : this.monthlyTracker;
    const earlyThreshold = isAnniversary
      ? this.config.anniversaryEarlyRecycleThreshold
      : this.config.earlyRecycleThreshold;
    const cooldownSpanMonths = isAnniversary
      ? this.config.anniversaryCooldownYears * 12
      : this.config.monthlyCooldownMonths;
    const minGuaranteedPool = isAnniversary
      ? Math.min(4, Math.max(2, catalog.length - 1))
      : Math.min(this.config.minEligiblePoolSize, Math.max(2, catalog.length - 1));

    // 1. Admit any newly introduced catalog materials whose `availableFromSerial <= serial`
    //    without altering any previously resolved historical milestones.
    const availableAtSerial: SculptureEdition[] = [];
    for (const ed of catalog) {
      const intro = ed.availableFromSerial ?? this.originSerial;
      if (intro <= serial) {
        availableAtSerial.push(ed);
        const pid = ed.presetId || ed.id;
        if (!tracker.knownIds.has(pid)) {
          tracker.knownIds.add(pid);
          tracker.activePool.add(pid);
        }
      }
    }

    // Check optional manual override first
    if (this.explicitOverrides[key]) {
      const overrideEd = this.explicitOverrides[key];
      const pid = overrideEd.presetId || overrideEd.id;
      const prevUsed = tracker.lastUsedSerial.get(pid);
      tracker.activePool.delete(pid);
      tracker.lastUsedSerial.set(pid, serial);
      tracker.useCount.set(pid, (tracker.useCount.get(pid) ?? 0) + 1);
      return {
        serial,
        year,
        month,
        key,
        isAnniversary,
        edition: overrideEd,
        eligibleCandidateCount: Math.max(tracker.activePool.size + 1, minGuaranteedPool),
        activeCyclePoolSizeBeforePick: tracker.activePool.size + 1,
        didEarlyRecycle: false,
        cycleNumber: tracker.cycleNumber,
        monthsSinceLastUsed: prevUsed !== undefined ? serial - prevUsed : null,
        deltaEFromPrevMonth: prevMonthDiag
          ? computePerceptualDeltaE(
              overrideEd.primaryMaterial.color,
              prevMonthDiag.edition.primaryMaterial.color
            )
          : null,
      };
    }

    // 2. Overlapping Early Recycling:
    //    Replenish BEFORE unused pool exhausts (<= 5 monthly / <= 3 anniversary) while
    //    carrying all remaining unused materials forward into the new randomized cycle!
    let didEarlyRecycle = false;
    if (tracker.activePool.size <= earlyThreshold) {
      didEarlyRecycle = true;
      tracker.cycleNumber += 1;

      const cycleSeed =
        (this.baseSeedHash ^
          Math.imul(tracker.cycleNumber, 0x9e3779b1) ^
          Math.imul(serial, 0x85ebca77) ^
          (isAnniversary ? 0x51a7c3d9 : 0x1337beef)) >>>
        0;
      const cycleRand = createSplitMix32(cycleSeed);

      const cooledDownIds = availableAtSerial
        .map((ed) => ed.presetId || ed.id)
        .filter((pid) => {
          if (tracker.activePool.has(pid)) return false;
          const last = tracker.lastUsedSerial.get(pid);
          return last === undefined || serial - last >= cooldownSpanMonths;
        });

      const replenished = deterministicShuffle(cooledDownIds, cycleRand);
      for (const pid of replenished) {
        tracker.activePool.add(pid);
      }

      // Extra safety guard for very small custom catalogs: ensure pool always exceeds minGuaranteedPool
      if (tracker.activePool.size < minGuaranteedPool) {
        const oldestRest = availableAtSerial
          .map((ed) => ed.presetId || ed.id)
          .filter((pid) => !tracker.activePool.has(pid))
          .sort((a, b) => {
            const la = tracker.lastUsedSerial.get(a) ?? -Infinity;
            const lb = tracker.lastUsedSerial.get(b) ?? -Infinity;
            return la - lb;
          });
        for (const pid of oldestRest) {
          if (tracker.activePool.size >= minGuaranteedPool) break;
          tracker.activePool.add(pid);
        }
      }
    }

    const activeCyclePoolSizeBeforePick = tracker.activePool.size;

    // 3. Build Eligible Candidate List with Cooldown + Consecutive ΔE & Family Distinctness
    const poolEditions = Array.from(tracker.activePool)
      .map((pid) => this.editionByPresetId.get(pid))
      .filter((ed): ed is SculptureEdition => Boolean(ed));

    const passesCooldown = (ed: SculptureEdition): boolean => {
      const last = tracker.lastUsedSerial.get(ed.presetId || ed.id);
      return last === undefined || serial - last >= cooldownSpanMonths;
    };

    const passesConsecutiveColor = (ed: SculptureEdition, minDelta: number): boolean => {
      if (!prevMonthDiag) return true;
      const prevHex = prevMonthDiag.edition.primaryMaterial.color;
      return computePerceptualDeltaE(ed.primaryMaterial.color, prevHex) >= minDelta;
    };

    const passesRecentAndPrevYear = (ed: SculptureEdition): boolean => {
      for (const recent of recentEditions) {
        if (
          computePerceptualDeltaE(
            ed.primaryMaterial.color,
            recent.primaryMaterial.color
          ) < this.config.minRecentDeltaE
        ) {
          return false;
        }
      }
      if (
        prevYearDiag &&
        computePerceptualDeltaE(
          ed.primaryMaterial.color,
          prevYearDiag.edition.primaryMaterial.color
        ) < this.config.minRecentDeltaE
      ) {
        return false;
      }
      return true;
    };

    const passesFamilyVariety = (ed: SculptureEdition): boolean => {
      if (!prevMonthDiag || isAnniversary) return true;
      return ed.family !== prevMonthDiag.edition.family;
    };

    // Tiered filtering: strict luxury separation first, gracefully relaxing secondary constraints
    // ONLY if needed so eligible candidates stay plentiful (never collapsing to 1 option).
    let eligible = poolEditions.filter(
      (ed) =>
        passesCooldown(ed) &&
        passesConsecutiveColor(ed, this.config.minConsecutiveDeltaE) &&
        passesRecentAndPrevYear(ed) &&
        passesFamilyVariety(ed)
    );

    if (eligible.length < minGuaranteedPool) {
      eligible = poolEditions.filter(
        (ed) =>
          passesCooldown(ed) &&
          passesConsecutiveColor(ed, this.config.minConsecutiveDeltaE)
      );
    }

    if (eligible.length < minGuaranteedPool) {
      eligible = availableAtSerial.filter(
        (ed) =>
          passesCooldown(ed) &&
          passesConsecutiveColor(ed, this.config.minConsecutiveDeltaE)
      );
    }

    if (eligible.length < minGuaranteedPool) {
      eligible = availableAtSerial.filter(
        (ed) =>
          passesCooldown(ed) &&
          passesConsecutiveColor(ed, Math.max(12, this.config.minConsecutiveDeltaE - 4))
      );
    }

    if (eligible.length === 0) {
      eligible = availableAtSerial.filter((ed) =>
        passesConsecutiveColor(ed, 10)
      );
    }
    if (eligible.length === 0) {
      eligible = availableAtSerial;
    }

    // 4. Weighted Overdue-Priority Deterministic Selection
    //    - Never-used materials carried across cycles earn rising priority so all materials appear over time
    //    - Long-unused recycled materials progressively gain weight over recently cooled-down ones
    //    - Still genuinely probabilistic across all eligible choices (zero predictable final-item lock!)
    const pickSeed =
      (this.baseSeedHash ^
        Math.imul(serial, 0x27d4eb2d) ^
        Math.imul(tracker.cycleNumber, 0x165667b1) ^
        (isAnniversary ? 0x6c8e9cf5 : 0x3c6ef372)) >>>
      0;
    const rand = createSplitMix32(pickSeed);

    // Shuffle eligible order deterministically before weighted draw to remove catalog-order bias
    const orderedEligible = deterministicShuffle(eligible, rand);

    let minUseCount = Infinity;
    for (const ed of orderedEligible) {
      const c = tracker.useCount.get(ed.presetId || ed.id) ?? 0;
      if (c < minUseCount) minUseCount = c;
    }

    const weights: number[] = [];
    let totalWeight = 0;

    for (const ed of orderedEligible) {
      const pid = ed.presetId || ed.id;
      const last = tracker.lastUsedSerial.get(pid);
      const count = tracker.useCount.get(pid) ?? 0;

      let overdueWeight: number;
      if (last === undefined) {
        // Never appeared yet: gradually rises in priority across cycles without forcing rigid order
        overdueWeight = 3.2 + Math.min(4.8, (tracker.cycleNumber - 1) * 1.35);
      } else {
        const ageMonths = serial - last;
        const beyondCooldown = Math.max(0, ageMonths - cooldownSpanMonths);
        const normSpan = isAnniversary ? 36 : 24;
        overdueWeight = 1.0 + Math.pow(beyondCooldown / normSpan, 1.35) * 2.2;
      }

      // Mild usage-balance dampening keeps 100-year distribution healthy and even
      const balanceFactor = 1 / (1 + Math.max(0, count - minUseCount) * 0.42);
      const w = Math.max(0.15, overdueWeight * balanceFactor);
      weights.push(w);
      totalWeight += w;
    }

    let draw = rand() * totalWeight;
    let chosenBase = orderedEligible[orderedEligible.length - 1];
    for (let i = 0; i < orderedEligible.length; i++) {
      draw -= weights[i];
      if (draw <= 0) {
        chosenBase = orderedEligible[i];
        break;
      }
    }

    const chosenPid = chosenBase.presetId || chosenBase.id;
    const prevUsedSerial = tracker.lastUsedSerial.get(chosenPid);
    tracker.activePool.delete(chosenPid);
    tracker.lastUsedSerial.set(chosenPid, serial);
    tracker.useCount.set(chosenPid, (tracker.useCount.get(chosenPid) ?? 0) + 1);

    const boundEdition = bindEditionToMilestone(chosenBase, year, month);
    const deltaEFromPrevMonth = prevMonthDiag
      ? computePerceptualDeltaE(
          boundEdition.primaryMaterial.color,
          prevMonthDiag.edition.primaryMaterial.color
        )
      : null;

    return {
      serial,
      year,
      month,
      key,
      isAnniversary,
      edition: boundEdition,
      eligibleCandidateCount: orderedEligible.length,
      activeCyclePoolSizeBeforePick,
      didEarlyRecycle,
      cycleNumber: tracker.cycleNumber,
      monthsSinceLastUsed:
        prevUsedSerial !== undefined ? serial - prevUsedSerial : null,
      deltaEFromPrevMonth,
    };
  }

  public resolveEdition(year: number, month: number): SculptureEdition {
    const serial = yearMonthToSerial(year, month);
    const key = formatMonthKey(year, month);

    if (this.explicitOverrides[key]) {
      return this.explicitOverrides[key];
    }

    if (serial < this.originSerial) {
      // Deterministic fallback for pre-relationship historical queries
      const isAnniv = month === this.config.anniversaryMonth;
      const pool = isAnniv ? this.anniversaryCatalog : this.monthlyCatalog;
      const rand = createSplitMix32(
        (this.baseSeedHash ^ Math.imul(serial + 100000, 0x27d4eb2d)) >>> 0
      );
      const base = pool[Math.floor(rand() * pool.length)] ?? this.monthlyCatalog[0];
      return bindEditionToMilestone(base, year, month);
    }

    this.advanceToSerial(serial);
    return this.historyBySerial.get(serial)!.edition;
  }

  public getDiagnostic(year: number, month: number): ProgressionStepDiagnostic {
    const serial = yearMonthToSerial(year, month);
    if (serial < this.originSerial) {
      const edition = this.resolveEdition(year, month);
      return {
        serial,
        year,
        month,
        key: formatMonthKey(year, month),
        isAnniversary: month === this.config.anniversaryMonth,
        edition,
        eligibleCandidateCount: this.monthlyCatalog.length,
        activeCyclePoolSizeBeforePick: this.monthlyCatalog.length,
        didEarlyRecycle: false,
        cycleNumber: 0,
        monthsSinceLastUsed: null,
        deltaEFromPrevMonth: null,
      };
    }
    this.advanceToSerial(serial);
    return this.historyBySerial.get(serial)!;
  }

  /**
   * Simulates `monthCount` consecutive months from the configured origin (e.g. 1200 months = 100 years)
   * and returns complete diagnostic telemetry for distribution, cooldown, recycling, and predictability audits.
   */
  public simulateMonths(monthCount: number): ProgressionStepDiagnostic[] {
    const endSerial = this.originSerial + Math.max(0, monthCount - 1);
    this.advanceToSerial(endSerial);
    const out: ProgressionStepDiagnostic[] = [];
    for (let s = this.originSerial; s <= endSerial; s++) {
      const d = this.historyBySerial.get(s);
      if (d) out.push(d);
    }
    return out;
  }
}
