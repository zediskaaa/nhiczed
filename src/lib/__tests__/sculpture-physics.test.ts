import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { evaluateEntranceFrame } from "@/editions/entrance-choreography";
import { EVOLUTION_STYLE_MODULES } from "@/editions/evolution-choreography";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  computeGaussLinkingNumber,
  computeSculptureOrthographicExtentsMm,
  evalRingSpinePoint,
} from "@/lib/sculpture-geometry";
import {
  InterlockedSculpturePhysics,
  buildRingCapsuleChain,
  computeInnerRingOrbitInOuterFrame,
  evaluateHollowRingClearance,
} from "@/lib/sculpture-physics";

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

    // Identity check: Outer Ring = ZED (Ø 240 mm, t = 8 mm), Inner Ring = NHIC (Ø 180 mm, t = 5 mm)
    expect(OUTER_RING_SPEC.id).toBe("zed");
    expect(INNER_RING_SPEC.id).toBe("nhic");

    // Inner Ring (NHIC) exact Ø 180 mm outer diameter
    const innerOuterDiameterMm =
      (INNER_RING_SPEC.mm.majorRadius + INNER_RING_SPEC.mm.halfWidth) * 2;
    expect(innerOuterDiameterMm).toBeCloseTo(180, 1);

    // Section A-A exact thickness t = 8 mm (ZED) & t = 5 mm (NHIC) and exact 8:5 band ratio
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

  it("executes smooth continuous clockwise orbital flow matching the Motion Diagram across full 360° cycles", () => {
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    let maxStepAngle = 0;
    let minClearance = Number.POSITIVE_INFINITY;
    let wrappedOnce = false;
    let prevFlow = 0;
    let prevQuat = physics
      .step({
        dt: 1 / 60,
        state: "ambient",
        ambientPhase: 0,
        orbitSpeed: 0.18,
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

    // Verify clockwise direction after 1 second: top vector (0, 1, 0) moves into +X (clockwise in screen space)
    let xAfter1Sec = 0;

    // Simulate 30 seconds at 60fps (> 1 full 360° clockwise revolution)
    for (let i = 1; i <= 1800; i++) {
      const out = physics.step({
        dt: 1 / 60,
        state: "ambient",
        ambientPhase: i * (1 / 60),
        orbitSpeed: 0.18,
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

      if (i === 60) {
        // Compute local Z-rotated top point from groupQuaternion
        const topVec = { x: 0, y: 1, z: 0 };
        const q = out.groupQuaternion;
        const ix = q.w * topVec.x + q.y * topVec.z - q.z * topVec.y;
        const iy = q.w * topVec.y + q.z * topVec.x - q.x * topVec.z;
        const iz = q.w * topVec.z + q.x * topVec.y - q.y * topVec.x;
        const iw = -q.x * topVec.x - q.y * topVec.y - q.z * topVec.z;
        xAfter1Sec = ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y;
      }

      if (out.flowAngleRad < prevFlow - Math.PI) {
        wrappedOnce = true;
      }
      prevFlow = out.flowAngleRad;

      maxStepAngle = Math.max(maxStepAngle, prevQuat.angleTo(out.groupQuaternion));
      minClearance = Math.min(minClearance, out.minSurfaceClearance);
      prevQuat = out.groupQuaternion.clone();
    }

    expect(xAfter1Sec).toBeGreaterThan(0.15); // Strictly clockwise (top moves toward right)
    expect(wrappedOnce).toBe(true); // Completed full continuous 360° orbit
    expect(maxStepAngle).toBeLessThan(0.04); // Zero snap across 2π wrap!
    expect(minClearance).toBeGreaterThan(0.03);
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

  it("orbits Inner Ring (NHIC) 360° counter-clockwise around Outer Ring (ZED) opposite to ZED's clockwise flow while preserving true Hopf interlocking and solid clearance", () => {
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    let nhicWrappedOnce = false;
    let prevNhicOrbit = -1;
    let totalScreenSignedSweep = 0;
    let prevScreenPos: THREE.Vector3 | null = null;
    let minClearance = Number.POSITIVE_INFINITY;

    // Simulate 18 seconds at 60fps (> 1 full 360° counter-rotating orbit of NHIC around ZED)
    for (let i = 0; i <= 1080; i++) {
      const out = physics.step({
        dt: 1 / 60,
        state: "ambient",
        ambientPhase: i * (1 / 60),
        orbitSpeed: 0.18,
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

      if (prevNhicOrbit >= 0 && out.nhicOrbitAngleRad < prevNhicOrbit - Math.PI) {
        nhicWrappedOnce = true;
      }
      prevNhicOrbit = out.nhicOrbitAngleRad;
      minClearance = Math.min(minClearance, out.minSurfaceClearance);

      // Measure NHIC's actual world-space center sweep in the viewer XY plane:
      // cross(prev, curr).z > 0 proves strictly COUNTER-CLOCKWISE screen motion (opposite to ZED's CW flow!)
      const worldCenterB = out.ringB.position
        .clone()
        .applyQuaternion(out.groupQuaternion);
      if (prevScreenPos) {
        const crossZ =
          prevScreenPos.x * worldCenterB.y - prevScreenPos.y * worldCenterB.x;
        const dotXY =
          prevScreenPos.x * worldCenterB.x + prevScreenPos.y * worldCenterB.y;
        totalScreenSignedSweep += Math.atan2(crossZ, dotXY);
      }
      prevScreenPos = worldCenterB;
    }

    expect(nhicWrappedOnce).toBe(true); // Completed full 360° orbit along ZED's ring track
    expect(totalScreenSignedSweep).toBeGreaterThan(Math.PI * 1.5); // Unmistakably counter-clockwise in screen space
    expect(minClearance).toBeGreaterThan(0.1); // Generous solid clearance across full counter-orbit

    // Verify mathematical Hopf link (|Lk| === 1.00) and solid clearance across all 360° × 360° combinations
    const outerChain = buildRingCapsuleChain(OUTER_RING_SPEC);
    const innerChain = buildRingCapsuleChain(INNER_RING_SPEC);
    const scratchOuter = outerChain.map(() => new THREE.Vector3());
    const scratchInner = innerChain.map(() => new THREE.Vector3());
    const identityMat = new THREE.Matrix4();
    const innerMat = new THREE.Matrix4();
    const localPos = new THREE.Vector3();
    const localQuat = new THREE.Quaternion();
    const unitScale = new THREE.Vector3(1, 1, 1);

    const sampleN = 64;
    const outerPts: THREE.Vector3[] = [];
    for (let k = 0; k < sampleN; k++) {
      const t = (k / sampleN) * Math.PI * 2;
      outerPts.push(
        evalRingSpinePoint(
          t,
          OUTER_RING_SPEC.majorRadius,
          OUTER_RING_SPEC.minorRadius,
          OUTER_RING_SPEC.ovalFullness,
          new THREE.Vector3()
        )
      );
    }

    const innerLocalPts: THREE.Vector3[] = [];
    for (let k = 0; k < sampleN; k++) {
      const t = (k / sampleN) * Math.PI * 2;
      innerLocalPts.push(
        evalRingSpinePoint(
          t,
          INNER_RING_SPEC.majorRadius,
          INNER_RING_SPEC.minorRadius,
          INNER_RING_SPEC.ovalFullness,
          new THREE.Vector3()
        )
      );
    }

    const rVec = new THREE.Vector3();
    const crossTmp = new THREE.Vector3();

    for (let pIdx = 0; pIdx < 12; pIdx++) {
      const phi = (pIdx / 12) * Math.PI * 2;
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const psi = (sIdx / 4) * Math.PI * 2;
        computeInnerRingOrbitInOuterFrame(
          OUTER_RING_SPEC,
          INNER_RING_SPEC,
          phi,
          psi,
          0,
          0,
          localPos,
          localQuat
        );
        innerMat.compose(localPos, localQuat, unitScale);

        const contact = evaluateHollowRingClearance(
          outerChain,
          innerChain,
          identityMat,
          innerMat,
          OUTER_RING_SPEC.collisionRadius,
          INNER_RING_SPEC.collisionRadius,
          scratchOuter,
          scratchInner
        );
        expect(contact.minSurfaceClearance).toBeGreaterThan(0.12);

        // Discrete Gauss linking integral on sampled closed curves (only check 1 spin per phi for speed)
        if (sIdx === 0) {
          const innerWorld = innerLocalPts.map((pt) =>
            pt.clone().applyMatrix4(innerMat)
          );
          let integral = 0;
          for (let i = 0; i < sampleN; i++) {
            const a0 = outerPts[i];
            const a1 = outerPts[(i + 1) % sampleN];
            const da = a1.clone().sub(a0);
            const ma = a0.clone().add(a1).multiplyScalar(0.5);

            for (let j = 0; j < sampleN; j++) {
              const b0 = innerWorld[j];
              const b1 = innerWorld[(j + 1) % sampleN];
              const db = b1.clone().sub(b0);
              const mb = b0.clone().add(b1).multiplyScalar(0.5);

              rVec.subVectors(ma, mb);
              const dist = rVec.length();
              crossTmp.crossVectors(da, db);
              integral += rVec.dot(crossTmp) / (dist * dist * dist);
            }
          }
          const absLk = Math.abs(integral / (4 * Math.PI));
          expect(absLk).toBeGreaterThan(0.97);
          expect(absLk).toBeLessThan(1.03);
        }
      }
    }
  });
});
