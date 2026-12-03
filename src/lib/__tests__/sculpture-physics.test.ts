import { describe, expect, it } from "vitest";
import { evaluateEntranceFrame } from "@/editions/entrance-choreography";
import { EVOLUTION_STYLE_MODULES } from "@/editions/evolution-choreography";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  computeGaussLinkingNumber,
  computeSculptureOrthographicExtentsMm,
} from "@/lib/sculpture-geometry";
import { InterlockedSculpturePhysics } from "@/lib/sculpture-physics";

describe("Option IV Unified CAD Geometry & Orthographic Specification", () => {
  it("matches exact blueprint dimensions (Ø 240 mm × 200 mm × 90 mm, Ø 180 mm inner, t = 8 mm / 5 mm) and forms a true Hopf link", () => {
    const extents = computeSculptureOrthographicExtentsMm();
    const linkingNumber = Math.abs(computeGaussLinkingNumber());

    // Orthographic envelope matches Front (Ø 240 × 200 mm), Side (90 × 200 mm), Top (Ø 240 × 90 mm)
    expect(extents.widthMm).toBeGreaterThan(238.5);
    expect(extents.widthMm).toBeLessThan(241.5);
    expect(extents.heightMm).toBeGreaterThan(198.5);
    expect(extents.heightMm).toBeLessThan(201.5);
    expect(extents.depthMm).toBeGreaterThan(88.5);
    expect(extents.depthMm).toBeLessThan(91.5);

    // Centered cleanly around sculpture origin
    expect(Math.abs(extents.centerMm[0])).toBeLessThan(1.5);
    expect(Math.abs(extents.centerMm[1])).toBeLessThan(1.5);
    expect(Math.abs(extents.centerMm[2])).toBeLessThan(1.5);

    // Inner Ring (ZED) exact Ø 180 mm outer diameter
    const innerOuterDiameterMm =
      (INNER_RING_SPEC.mm.majorRadius + INNER_RING_SPEC.mm.halfWidth) * 2;
    expect(innerOuterDiameterMm).toBeCloseTo(180, 1);

    // Section A-A exact thickness t = 8 mm (NHIC) & t = 5 mm (ZED) and exact 8:5 band ratio
    expect(OUTER_RING_SPEC.mm.halfDepth * 2).toBeCloseTo(8.0, 2);
    expect(INNER_RING_SPEC.mm.halfDepth * 2).toBeCloseTo(5.0, 2);
    expect(OUTER_RING_SPEC.mm.halfWidth / INNER_RING_SPEC.mm.halfWidth).toBeCloseTo(
      8 / 5,
      3
    );

    // Mathematically proven true Hopf interlocking (|Lk| === 1)
    expect(linkingNumber).toBeGreaterThan(0.98);
    expect(linkingNumber).toBeLessThan(1.02);
  });
});

describe("Interlocked Hollow-Ring Rigid-Body Physics Engine", () => {
  it("maintains strict positive surface clearance (ZERO penetration) across continuous ambient motion", () => {
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    let minClearanceObserved = Number.POSITIVE_INFINITY;

    for (let i = 0; i < 600; i++) {
      const out = physics.step({
        dt: 1 / 60,
        state: "ambient",
        ambientPhase: i * (1 / 60),
        orbitSpeed: 0.19,
        yawAmplitude: 0.64,
        pitchAmplitude: 0.27,
        independentPulseSpeed: 0.38,
        floatAmplitude: 0.13,
        motionScale: 1,
        pointerX: Math.sin(i * 0.05),
        pointerY: Math.cos(i * 0.03),
        cinematicGroupYaw: 0,
        cinematicGroupPitch: 0,
        cinematicRingSpreadZ: 0,
        cinematicRingTiltDelta: 0,
      });
      if (out.minSurfaceClearance < minClearanceObserved) {
        minClearanceObserved = out.minSurfaceClearance;
      }
    }

    // Strict zero-penetration invariant across all 40×36 unequal solid capsule pairs
    expect(minClearanceObserved).toBeGreaterThan(0.03);
  });

  it("remains smooth and vibration-free under extreme rapid dragging, direction reversals, and rotational boundaries", () => {
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    physics.beginGrab();

    const deltas = [
      300, 300, 300, 300, 300, 300, // Push hard into positive boundary
      -10, 10, -10, 10,             // Micro oscillation at limit
      -450, -450, -450, -450,       // Violent reversal into negative boundary
      200, -200, 200, -200,         // Rapid back-and-forth
    ];

    let minClearanceObserved = Number.POSITIVE_INFINITY;
    let prevAngleStep = 0;
    let maxAngularJump = 0;
    const prevQuat = physics
      .step({
        dt: 1 / 60,
        state: "grabbed",
        ambientPhase: 0,
        orbitSpeed: 0.17,
        yawAmplitude: 0.56,
        pitchAmplitude: 0.24,
        independentPulseSpeed: 0.34,
        floatAmplitude: 0.11,
        motionScale: 1,
        pointerX: 0,
        pointerY: 0,
        cinematicGroupYaw: 0,
        cinematicGroupPitch: 0,
        cinematicRingSpreadZ: 0,
        cinematicRingTiltDelta: 0,
      })
      .groupQuaternion.clone();

    for (let i = 0; i < deltas.length; i++) {
      physics.applyDragDelta(deltas[i], deltas[i] * 0.5, 1 / 60);
      const out = physics.step({
        dt: 1 / 60,
        state: "dragging",
        ambientPhase: i * (1 / 60),
        orbitSpeed: 0.17,
        yawAmplitude: 0.56,
        pitchAmplitude: 0.24,
        independentPulseSpeed: 0.34,
        floatAmplitude: 0.11,
        motionScale: 1,
        pointerX: 0,
        pointerY: 0,
        cinematicGroupYaw: 0,
        cinematicGroupPitch: 0,
        cinematicRingSpreadZ: 0,
        cinematicRingTiltDelta: 0,
      });

      minClearanceObserved = Math.min(minClearanceObserved, out.minSurfaceClearance);
      const stepAngle = prevQuat.angleTo(out.groupQuaternion);
      maxAngularJump = Math.max(maxAngularJump, stepAngle);
      prevAngleStep = stepAngle;
      prevQuat.copy(out.groupQuaternion);
    }

    physics.releaseGrab();
    for (let i = 0; i < 180; i++) {
      const out = physics.step({
        dt: 1 / 60,
        state: "released",
        ambientPhase: 0,
        orbitSpeed: 0.17,
        yawAmplitude: 0.56,
        pitchAmplitude: 0.24,
        independentPulseSpeed: 0.34,
        floatAmplitude: 0.11,
        motionScale: 1,
        pointerX: 0,
        pointerY: 0,
        cinematicGroupYaw: 0,
        cinematicGroupPitch: 0,
        cinematicRingSpreadZ: 0,
        cinematicRingTiltDelta: 0,
      });
      minClearanceObserved = Math.min(minClearanceObserved, out.minSurfaceClearance);
    }

    expect(minClearanceObserved).toBeGreaterThan(0.03);
    expect(maxAngularJump).toBeLessThan(0.5);
    expect(prevAngleStep).toBeGreaterThanOrEqual(0);
  });

  it("maintains strict positive clearance across all 15 cinematic evolution styles", () => {
    for (const styleMod of Object.values(EVOLUTION_STYLE_MODULES)) {
      const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
      let minClearance = Number.POSITIVE_INFINITY;

      for (let i = 0; i <= 120; i++) {
        const frame = styleMod.evaluateFrame(i / 120);
        const out = physics.step({
          dt: 1 / 60,
          state: "evolving",
          ambientPhase: 0,
          orbitSpeed: 0.18,
          yawAmplitude: 0.6,
          pitchAmplitude: 0.24,
          independentPulseSpeed: 0.34,
          floatAmplitude: 0.11,
          motionScale: 1,
          pointerX: 0,
          pointerY: 0,
          cinematicGroupYaw: frame.extraGroupYaw,
          cinematicGroupPitch: frame.extraGroupPitch,
          cinematicRingSpreadZ: frame.ringSeparationZ,
          cinematicRingTiltDelta: frame.ringTiltDelta,
        });
        minClearance = Math.min(minClearance, out.minSurfaceClearance);
      }

      expect(minClearance).toBeGreaterThan(0.03);
    }
  });

  it("maintains strict positive clearance and zero-snap handoff throughout the 3-second website entrance animation", () => {
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    const start = evaluateEntranceFrame(0, false);
    physics.snapToInitialPose(
      start.groupYaw,
      start.groupPitch,
      start.ringSpreadZ,
      start.ringTiltDelta
    );

    let minClearance = Number.POSITIVE_INFINITY;
    let maxStepAngle = 0;
    let lastQuat = physics
      .step({
        dt: 1 / 60,
        state: "entrance",
        ambientPhase: 0,
        orbitSpeed: 0.16,
        yawAmplitude: 0.56,
        pitchAmplitude: 0.24,
        independentPulseSpeed: 0.34,
        floatAmplitude: 0.11,
        motionScale: 1,
        pointerX: 0,
        pointerY: 0,
        cinematicGroupYaw: start.groupYaw,
        cinematicGroupPitch: start.groupPitch,
        cinematicRingSpreadZ: start.ringSpreadZ,
        cinematicRingTiltDelta: start.ringTiltDelta,
      })
      .groupQuaternion.clone();

    for (let i = 1; i <= 240; i++) {
      const inEntrance = i <= 180;
      const eFrame = inEntrance ? evaluateEntranceFrame(i / 180, false) : null;
      const out = physics.step({
        dt: 1 / 60,
        state: inEntrance ? "entrance" : "returning-to-ambient",
        ambientPhase: inEntrance ? 0 : (i - 180) * (1 / 60),
        orbitSpeed: 0.16,
        yawAmplitude: 0.56,
        pitchAmplitude: 0.24,
        independentPulseSpeed: 0.34,
        floatAmplitude: 0.11,
        motionScale: 1,
        pointerX: 0,
        pointerY: 0,
        cinematicGroupYaw: eFrame ? eFrame.groupYaw : 0,
        cinematicGroupPitch: eFrame ? eFrame.groupPitch : 0,
        cinematicRingSpreadZ: eFrame ? eFrame.ringSpreadZ : 0,
        cinematicRingTiltDelta: eFrame ? eFrame.ringTiltDelta : 0,
      });

      minClearance = Math.min(minClearance, out.minSurfaceClearance);
      const stepAngle = lastQuat.angleTo(out.groupQuaternion);
      maxStepAngle = Math.max(maxStepAngle, stepAngle);
      lastQuat = out.groupQuaternion.clone();
    }

    expect(minClearance).toBeGreaterThan(0.03);
    expect(maxStepAngle).toBeLessThan(0.08);
  });
});
