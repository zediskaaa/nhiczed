import { describe, expect, it } from "vitest";
import {
  CURATED_EDITION_LIST,
  MATERIAL_EDITION_PRESETS,
  computePerceptualDeltaE,
  resolveEditionForYearMonth,
} from "@/editions/catalog";
import {
  ENTRANCE_TIMING,
  evaluateEntranceFrame,
} from "@/editions/entrance-choreography";
import {
  EVOLUTION_STYLE_MODULES,
  EVOLUTION_TIMING_CONSTANTS,
  evaluateRewindFrame,
} from "@/editions/evolution-choreography";
import { resolveSoundProfileForEdition } from "@/lib/cinematic-audio";
import {
  evaluateTimepieceState,
  zonedWallClockToEpochMs,
} from "@/lib/timepiece-engine";

describe("Extensible 64-Edition Catalog & 6-Phase Evolution System", () => {
  it("provides at least 60 curated luxury material editions across distinct families", () => {
    expect(CURATED_EDITION_LIST.length).toBeGreaterThanOrEqual(64);
    const families = new Set(CURATED_EDITION_LIST.map((e) => e.family));
    expect(families.size).toBeGreaterThanOrEqual(12);
  });

  it("switches activeEdition at midnight on the 3rd and retains the evolved edition all month", () => {
    const dec2Late = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 2, hour: 23, minute: 59, second: 59 },
      "Asia/Manila"
    );
    const dec3Midnight = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const dec4AfterCelebration = zonedWallClockToEpochMs(
      { year: 2026, month: 12, day: 4, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );
    const jan3Midnight = zonedWallClockToEpochMs(
      { year: 2027, month: 1, day: 3, hour: 0, minute: 0, second: 0 },
      "Asia/Manila"
    );

    expect(evaluateTimepieceState(dec2Late).activeEdition.key).toBe("2026-11");

    const onDec3 = evaluateTimepieceState(dec3Midnight);
    expect(onDec3.mode).toBe("celebration");
    expect(onDec3.activeEdition.key).toBe("2026-12");
    expect(onDec3.previousEdition.key).toBe("2026-11");

    const onDec4 = evaluateTimepieceState(dec4AfterCelebration);
    expect(onDec4.mode).toBe("normal");
    expect(onDec4.activeEdition.key).toBe("2026-12");

    const onJan3 = evaluateTimepieceState(jan3Midnight);
    expect(onJan3.mode).toBe("celebration");
    expect(onJan3.activeEdition.key).toBe("2027-01");
    expect(onJan3.previousEdition.key).toBe("2026-12");
  });

  it("assigns Sovereign Crystal Anniversary editions on October 3 and remains distinct across years", () => {
    const oct2026 = resolveEditionForYearMonth(2026, 10);
    const oct2027 = resolveEditionForYearMonth(2027, 10);
    const oct2035 = resolveEditionForYearMonth(2035, 10);

    expect(oct2026.hasInnerSovereignRing).toBe(true);
    expect(oct2026.evolutionStyle).toBe("diamond-crystallization");
    expect(oct2027.hasInnerSovereignRing).toBe(true);
    expect(oct2035.hasInnerSovereignRing).toBe(true);
    expect(oct2026.primaryMaterial.color).not.toBe(oct2027.primaryMaterial.color);
  });

  it("generates deterministic, perceptually distinct editions well beyond the 64 curated presets without wrapping", () => {
    const m1 = resolveEditionForYearMonth(2034, 4);
    const m2 = resolveEditionForYearMonth(2034, 5);
    const mNextYear = resolveEditionForYearMonth(2035, 4);

    // Deterministic across calls
    expect(resolveEditionForYearMonth(2034, 4).primaryMaterial.color).toBe(
      m1.primaryMaterial.color
    );

    // Perceptual color distance guarantees consecutive & year-over-year distinctness
    expect(
      computePerceptualDeltaE(m1.primaryMaterial.color, m2.primaryMaterial.color)
    ).toBeGreaterThanOrEqual(16);
    expect(
      computePerceptualDeltaE(
        m1.primaryMaterial.color,
        mNextYear.primaryMaterial.color
      )
    ).toBeGreaterThanOrEqual(16);
  });

  it("enforces strictly monotonic zero-hesitation forward progression, exact 2π closure, and seamless rewind across all 15 styles", () => {
    const modules = Object.values(EVOLUTION_STYLE_MODULES);
    expect(modules.length).toBe(15);

    for (const mod of modules) {
      let prevYaw = -1;
      let prevWave = -1;

      // Sample 200 fine steps to mathematically guarantee zero mid-shot reversals or steps
      for (let i = 0; i <= 200; i++) {
        const t = i / 200;
        const f = mod.evaluateFrame(t);
        expect(f.extraGroupYaw).toBeGreaterThanOrEqual(prevYaw - 1e-7);
        expect(f.shaderWaveProgress).toBeGreaterThanOrEqual(prevWave - 1e-7);
        prevYaw = f.extraGroupYaw;
        prevWave = f.shaderWaveProgress;
      }

      const preImpact = mod.evaluateFrame(EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM - 0.03);
      const atTransformStart = mod.evaluateFrame(EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM + 0.02);
      const midTransform = mod.evaluateFrame(0.46);
      const atMaterialRevealed = mod.evaluateFrame(
        EVOLUTION_TIMING_CONSTANTS.MATERIAL_REVEALED_NORM
      );
      const duringShockwave = mod.evaluateFrame(
        EVOLUTION_TIMING_CONSTANTS.RIPPLE_RELEASE_NORM + 0.07
      );
      const finalSettlement = mod.evaluateFrame(0.93);
      const done = mod.evaluateFrame(1.0);

      // Phase 1 Anticipation: neutral shake builds, ZERO material exposure, ZERO colored glow/ripple
      expect(preImpact.cameraShakeIntensity).toBeGreaterThan(0.05);
      expect(preImpact.shaderWaveProgress).toBe(0);
      expect(preImpact.environmentColorBlend).toBe(0);
      expect(preImpact.shockwaveProgress).toBe(-1);
      expect(preImpact.rippleLightIntensity).toBe(0);

      // Phase 2 Material Transformation: rings transform FIRST while environment & ripple stay concealed!
      expect(atTransformStart.impactPulse).toBeGreaterThan(0);
      expect(atTransformStart.cameraImpactImpulse).toBeGreaterThan(0.15);
      expect(atTransformStart.environmentColorBlend).toBe(0);
      expect(atTransformStart.shockwaveProgress).toBe(-1);
      expect(atTransformStart.rippleLightIntensity).toBe(0);
      expect(midTransform.shaderWaveProgress).toBeGreaterThan(0.2);
      expect(midTransform.shaderWaveProgress).toBeLessThan(0.95);
      expect(midTransform.shockwaveProgress).toBe(-1);

      // Phase 3 Color Reveal: rings reach 100% transformed BEFORE shockwave releases at 0.65
      expect(atMaterialRevealed.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(atMaterialRevealed.shockwaveProgress).toBe(-1);

      // Phase 4 Refractive Shockwave: releases AFTER the sculpture has unveiled its new color!
      expect(duringShockwave.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(duringShockwave.environmentColorBlend).toBeGreaterThan(0.9);
      expect(duringShockwave.shockwaveProgress).toBeGreaterThan(0);
      expect(duringShockwave.shockwaveStrength).toBeGreaterThan(0.4);
      expect(duringShockwave.rippleLightIntensity).toBeGreaterThan(0.2);

      // Phase 5 Final Settlement: shockwave completely dissipated, clean unobstructed hero view before modal
      expect(finalSettlement.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(finalSettlement.shockwaveProgress).toBe(-1);
      expect(finalSettlement.shockwaveStrength).toBe(0);
      expect(finalSettlement.rippleLightIntensity).toBeCloseTo(0, 5);
      expect(finalSettlement.revealSweep).toBeGreaterThan(0);

      // Exact full 360° (2π) closure guarantees zero reverse-spin snap on ambient handoff
      expect(done.extraGroupYaw).toBeCloseTo(Math.PI * 2, 5);
      expect(done.shaderWaveProgress).toBeCloseTo(1, 5);
      expect(done.ringSeparationZ).toBeCloseTo(0, 5);
      expect(done.cameraShakeIntensity).toBe(0);
      expect(done.cameraImpactImpulse).toBe(0);
      expect(done.rippleLightIntensity).toBe(0);
    }

    // Verify continuous rewind cleanly reaches wave=0 without dead holds
    const rwStart = evaluateRewindFrame(0.0);
    const rwMid = evaluateRewindFrame(0.5);
    const rwEnd = evaluateRewindFrame(1.0);
    expect(rwStart.shaderWaveProgress).toBeCloseTo(1, 3);
    expect(rwMid.shaderWaveProgress).toBeLessThan(0.7);
    expect(rwEnd.shaderWaveProgress).toBeCloseTo(0, 3);
    expect(rwEnd.extraGroupYaw).toBeCloseTo(0, 5);
  });

  it("maps each material family to its dedicated modular sound profile", () => {
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["brushed-titanium"]).id).toBe("titanium");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["liquid-silver"]).id).toBe("liquid-metal");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["emerald-chrome"]).id).toBe("crystal");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["obsidian-chrome"]).id).toBe("obsidian");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["iridescent-chrome"]).id).toBe("iridescent");
    expect(resolveSoundProfileForEdition(MATERIAL_EDITION_PRESETS["diamond-crystal"]).id).toBe("anniversary");
  });

  it("choreographs the 3-second luxury website entrance smoothly from dark silhouettes to exact equilibrium", () => {
    expect(ENTRANCE_TIMING.DURATION_SEC).toBeCloseTo(3.0, 2);
    const start = evaluateEntranceFrame(0.0, false);
    const earlySilhouette = evaluateEntranceFrame(0.18, false);
    const sweepMid = evaluateEntranceFrame(0.7, false);
    const settled = evaluateEntranceFrame(1.0, false);

    // Phase 1: Dark opening with rim light leading ahead of key light to sculpt silhouettes
    expect(start.darknessVeil).toBeGreaterThan(0.6);
    expect(start.keyLightFactor).toBeLessThan(0.1);
    expect(earlySilhouette.rimLightFactor).toBeGreaterThan(earlySilhouette.keyLightFactor);

    // Phase 3: Directional studio reflection sweep active near settlement
    expect(sweepMid.revealSweep).toBeGreaterThan(-0.5);
    expect(sweepMid.revealSweep).toBeLessThan(1.5);

    // Phase 5: Exact zero-offset equilibrium guarantees zero snapping on ambient handoff
    expect(settled.darknessVeil).toBeCloseTo(0, 5);
    expect(settled.groupYaw).toBeCloseTo(0, 5);
    expect(settled.groupPitch).toBeCloseTo(0, 5);
    expect(settled.ringSpreadZ).toBeCloseTo(0, 5);
    expect(settled.ringTiltDelta).toBeCloseTo(0, 5);
    expect(settled.cameraDollyZ).toBeCloseTo(0, 5);
    expect(settled.sculptureScale).toBeCloseTo(1, 5);
    expect(settled.keyLightFactor).toBeCloseTo(1, 5);
    expect(settled.envMapFactor).toBeCloseTo(1, 5);
  });
});
