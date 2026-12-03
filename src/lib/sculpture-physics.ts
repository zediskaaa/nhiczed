import * as THREE from "three";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  evalRingSpinePoint,
  type ArchitecturalRingSpec,
  type SculptureCADSpecification,
} from "@/lib/sculpture-geometry";

export type SculptureInteractionState =
  | "entrance"
  | "ambient"
  | "grabbed"
  | "dragging"
  | "released"
  | "evolution-prep"
  | "evolving"
  | "celebration"
  | "replay-rewind"
  | "returning-to-ambient";

export { INNER_RING_SPEC, OUTER_RING_SPEC, SCULPTURE_CAD_SPEC };

/**
 * Builds local-space centerline vertices representing a hollow curved architectural ring
 * as a closed chain of solid 3D capsule segments (never filling the hollow opening).
 */
export function buildRingCapsuleChain(
  spec: ArchitecturalRingSpec
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < spec.capsuleCount; i++) {
    const t = (i / spec.capsuleCount) * Math.PI * 2;
    pts.push(
      evalRingSpinePoint(
        t,
        spec.majorRadius,
        spec.minorRadius,
        spec.ovalFullness,
        new THREE.Vector3()
      )
    );
  }
  return pts;
}

/**
 * Exact 3D closest distance squared between line segment P1-Q1 and line segment P2-Q2
 * (Ericson, Real-Time Collision Detection). Zero heap allocations.
 */
export function segmentSegmentDistanceSq(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
  outC1: THREE.Vector3,
  outC2: THREE.Vector3
): number {
  const d1x = q1.x - p1.x;
  const d1y = q1.y - p1.y;
  const d1z = q1.z - p1.z;

  const d2x = q2.x - p2.x;
  const d2y = q2.y - p2.y;
  const d2z = q2.z - p2.z;

  const rx = p1.x - p2.x;
  const ry = p1.y - p2.y;
  const rz = p1.z - p2.z;

  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;

  let s = 0;
  let t = 0;
  const EPS = 1e-8;

  if (a <= EPS && e <= EPS) {
    outC1.copy(p1);
    outC2.copy(p2);
    return rx * rx + ry * ry + rz * rz;
  }

  if (a <= EPS) {
    s = 0;
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;

      if (denom !== 0) {
        s = Math.min(1, Math.max(0, (b * f - c * e) / denom));
      } else {
        s = 0;
      }

      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }

  outC1.set(p1.x + d1x * s, p1.y + d1y * s, p1.z + d1z * s);
  outC2.set(p2.x + d2x * t, p2.y + d2y * t, p2.z + d2z * t);

  const dx = outC1.x - outC2.x;
  const dy = outC1.y - outC2.y;
  const dz = outC1.z - outC2.z;
  return dx * dx + dy * dy + dz * dz;
}

export interface RingContactAnalysis {
  /** Signed surface distance (centerlineDistance - (radiusOuter + radiusInner)). Strictly > 0 means ZERO penetration. */
  minSurfaceClearance: number;
  closestPointOuter: THREE.Vector3;
  closestPointInner: THREE.Vector3;
  /** Unit normal pointing from Inner Ring (NHIC) toward Outer Ring (ZED) at closest approach. */
  normalInnerToOuter: THREE.Vector3;
}

/**
 * Computes exact narrow-phase hollow-ring clearance across all compound capsule segments
 * of Outer Ring (ZED) and Inner Ring (NHIC) given their current rigid-body matrices.
 */
export function evaluateHollowRingClearance(
  localChainOuter: THREE.Vector3[],
  localChainInner: THREE.Vector3[],
  matrixOuter: THREE.Matrix4,
  matrixInner: THREE.Matrix4,
  collisionRadiusOuter: number,
  collisionRadiusInner: number,
  scratchOuter: THREE.Vector3[],
  scratchInner: THREE.Vector3[]
): RingContactAnalysis {
  const nOuter = localChainOuter.length;
  const nInner = localChainInner.length;

  for (let i = 0; i < nOuter; i++) {
    scratchOuter[i].copy(localChainOuter[i]).applyMatrix4(matrixOuter);
  }
  for (let j = 0; j < nInner; j++) {
    scratchInner[j].copy(localChainInner[j]).applyMatrix4(matrixInner);
  }

  let minDistSq = Number.POSITIVE_INFINITY;
  const bestOuter = new THREE.Vector3();
  const bestInner = new THREE.Vector3();
  const tmpOuter = new THREE.Vector3();
  const tmpInner = new THREE.Vector3();

  for (let i = 0; i < nOuter; i++) {
    const p1 = scratchOuter[i];
    const q1 = scratchOuter[(i + 1) % nOuter];
    for (let j = 0; j < nInner; j++) {
      const p2 = scratchInner[j];
      const q2 = scratchInner[(j + 1) % nInner];

      const dSq = segmentSegmentDistanceSq(p1, q1, p2, q2, tmpOuter, tmpInner);
      if (dSq < minDistSq) {
        minDistSq = dSq;
        bestOuter.copy(tmpOuter);
        bestInner.copy(tmpInner);
      }
    }
  }

  const centerDist = Math.sqrt(minDistSq);
  const normal = new THREE.Vector3().subVectors(bestOuter, bestInner);
  if (normal.lengthSq() > 1e-10) {
    normal.normalize();
  } else {
    normal.set(0, 0, 1);
  }

  return {
    minSurfaceClearance: centerDist - (collisionRadiusOuter + collisionRadiusInner),
    closestPointOuter: bestOuter,
    closestPointInner: bestInner,
    normalInnerToOuter: normal,
  };
}

const TWO_PI = Math.PI * 2;

/**
 * Iconic opening orbital position for Inner Ring (NHIC) along Outer Ring (ZED)'s oval track
 * (lower-right quadrant matching the signature balanced architectural silhouette).
 */
export const INITIAL_NHIC_ORBIT_PHI = -0.56;
export const INITIAL_NHIC_SELF_SPIN_PSI = 0.0;

// Module-level reusable scratch math objects for zero-GC 120Hz orbital kinematics
const _orbP = new THREE.Vector3();
const _orbPPrev = new THREE.Vector3();
const _orbPNext = new THREE.Vector3();
const _orbT = new THREE.Vector3();
const _orbROut = new THREE.Vector3();
const _orbV0 = new THREE.Vector3();
const _orbW0 = new THREE.Vector3();
const _orbX = new THREE.Vector3();
const _orbY = new THREE.Vector3();
const _orbBasis = new THREE.Matrix4();

/**
 * Evaluates Inner Ring (NHIC)'s exact counter-rotating orbital pose inside Outer Ring (ZED)'s
 * local frame at orbital track angle `orbitPhi` (advancing counter-clockwise along ZED's oval)
 * and own-axis counter-clockwise spin `selfSpinPsi`.
 *
 * Uses the exact Frenet-Darboux frame { R_out, T, B } of ZED's smooth oval spine with
 * elliptical radial half-span compensation `rRadial(selfSpinPsi)` so NHIC orbits 360° smoothly
 * through and around ZED's ring bar while mathematically preserving Hopf interlocking (|Lk| === 1.00)
 * and generous positive solid clearance at every angle.
 *
 * Shared by both `InterlockedSculpturePhysics` (Hero WebGL2/WebGL1/Canvas2D) and `BlueprintRingCanvas`.
 */
export function computeInnerRingOrbitInOuterFrame(
  outerSpec: ArchitecturalRingSpec,
  innerSpec: ArchitecturalRingSpec,
  orbitPhi: number,
  selfSpinPsi: number,
  dihedralOpen: number,
  radialBreath: number,
  outLocalPos: THREE.Vector3,
  outLocalQuat: THREE.Quaternion
): void {
  const eps = 1e-3;
  evalRingSpinePoint(
    orbitPhi,
    outerSpec.majorRadius,
    outerSpec.minorRadius,
    outerSpec.ovalFullness,
    _orbP
  );
  evalRingSpinePoint(
    orbitPhi - eps,
    outerSpec.majorRadius,
    outerSpec.minorRadius,
    outerSpec.ovalFullness,
    _orbPPrev
  );
  evalRingSpinePoint(
    orbitPhi + eps,
    outerSpec.majorRadius,
    outerSpec.minorRadius,
    outerSpec.ovalFullness,
    _orbPNext
  );

  // Counter-clockwise unit tangent T(phi) and outward radial unit vector R_out(phi) in ZED's XY plane
  _orbT.subVectors(_orbPNext, _orbPPrev).normalize();
  _orbROut.set(_orbT.y, -_orbT.x, 0).normalize();

  // Analytical radial half-span of NHIC's oval along R_out(phi) as NHIC spins around its own axis
  const cPsi = Math.cos(selfSpinPsi);
  const sPsi = Math.sin(selfSpinPsi);
  const rMaj = innerSpec.majorRadius;
  const rMin = innerSpec.minorRadius;
  const rRadial =
    1 / Math.sqrt((cPsi * cPsi) / (rMaj * rMaj) + (sPsi * sPsi) / (rMin * rMin));

  // Balanced inward offset keeping NHIC tightly nested around ZED's bar with generous clearance
  // on both the exterior side of ZED's bar and the opposite interior wall across all 360° × 360°
  const cosPhi = Math.cos(orbitPhi);
  const pullRatio = THREE.MathUtils.clamp(
    0.56 + 0.05 * cosPhi * cosPhi - radialBreath * 0.035,
    0.48,
    0.64
  );
  const inwardPull = rRadial * pullRatio;

  outLocalPos.copy(_orbP).addScaledVector(_orbROut, -inwardPull);

  // Sculptural architectural dihedral (~58° nominal matching SCULPTURE_CAD_SPEC, opening under cinematics)
  const alpha = THREE.MathUtils.clamp(
    THREE.MathUtils.degToRad(58) +
      Math.sin(orbitPhi * 2.0) * 0.08 +
      dihedralOpen * 0.62,
    0.78,
    1.34
  );
  const cA = Math.cos(alpha);
  const sA = Math.sin(alpha);

  // Orthonormal plane basis before self-spin: U0 = R_out, V0 = cos(a)*T + sin(a)*B, W0 = -sin(a)*T + cos(a)*B
  _orbV0.set(_orbT.x * cA, _orbT.y * cA, sA);
  _orbW0.set(-_orbT.x * sA, -_orbT.y * sA, cA);

  // Counter-clockwise own-axis spin (+selfSpinPsi around +W0)
  _orbX.set(
    _orbROut.x * cPsi + _orbV0.x * sPsi,
    _orbROut.y * cPsi + _orbV0.y * sPsi,
    _orbV0.z * sPsi
  );
  _orbY.set(
    -_orbROut.x * sPsi + _orbV0.x * cPsi,
    -_orbROut.y * sPsi + _orbV0.y * cPsi,
    _orbV0.z * cPsi
  );

  _orbBasis.makeBasis(_orbX, _orbY, _orbW0);
  outLocalQuat.setFromRotationMatrix(_orbBasis);
}

export interface RingPhysicsPose {
  quaternion: THREE.Quaternion;
  position: THREE.Vector3;
}

export interface SculpturePhysicsStepInput {
  dt: number;
  state: SculptureInteractionState;
  /** Ambient time accumulator (only advances when ambient controls the sculpture). */
  ambientPhase: number;
  orbitSpeed: number;
  yawAmplitude: number;
  pitchAmplitude: number;
  independentPulseSpeed: number;
  floatAmplitude: number;
  motionScale: number;
  /** Normalized cursor [-1..1] for gentle parallax in ambient state. */
  pointerX: number;
  pointerY: number;
  /** Cinematic offsets during Entrance / Evolution / Replay / Celebration states. */
  cinematicGroupYaw: number;
  cinematicGroupPitch: number;
  cinematicRingSpreadZ: number;
  cinematicRingTiltDelta: number;
}

export interface SculpturePhysicsOutput {
  groupQuaternion: THREE.Quaternion;
  groupPosition: THREE.Vector3;
  /** Outer Ring — ZED (Ø 240 mm, t = 8 mm). */
  ringA: RingPhysicsPose;
  /** Inner Ring — NHIC (Ø 180 mm, t = 5 mm). */
  ringB: RingPhysicsPose;
  /** Current continuous clockwise orbital flow angle of ZED (Outer Ring) in radians [0..2π). */
  flowAngleRad: number;
  /** Current counter-clockwise orbital angle of NHIC (Inner Ring) along ZED's track in radians [0..2π). */
  nhicOrbitAngleRad: number;
  minSurfaceClearance: number;
  contactImpulseStrength: number;
}

const FIXED_SUBSTEP = 1 / 120;
const MAX_SUBSTEPS = 6;

const MAX_DRAG_YAW = THREE.MathUtils.degToRad(138);
const MAX_DRAG_PITCH = THREE.MathUtils.degToRad(58);
const MAX_ANGULAR_VEL = 4.2;

/**
 * Fixed-timestep rigid-body & interaction coordinator for the asymmetric
 * Hopf-interlocked ZED (Outer Ø 240 mm, t = 8 mm) & NHIC (Inner Ø 180 mm, t = 5 mm) rings.
 * - Executes the blueprint Motion Diagram's Continuous Clockwise Orbital Flow with
 *   subtle 3D studio precession and harmonic ring-to-ring breathing.
 * - Uses Quaternion SLERP + critically-damped tracking (zeta = 1.0) so dragging is
 *   completely free of shaking, oscillation, or recursive boundary snaps.
 * - Uses exact unequal compound hollow-ring capsule collision detection (40×36 segments)
 *   to guarantee both solid chamfered architectural bars NEVER penetrate each other.
 */
export class InterlockedSculpturePhysics {
  private readonly outerSpec: ArchitecturalRingSpec;
  private readonly innerSpec: ArchitecturalRingSpec;
  private readonly localChainOuter: THREE.Vector3[];
  private readonly localChainInner: THREE.Vector3[];
  private readonly scratchOuter: THREE.Vector3[];
  private readonly scratchInner: THREE.Vector3[];

  // Sculpture-level quaternion orientation state (critically damped, zero gimbal lock)
  private currentGroupQuat = new THREE.Quaternion();
  private targetGroupQuat = new THREE.Quaternion();
  private groupPosition = new THREE.Vector3();

  // Continuous clockwise orbital flow angle [0..2π) for Outer Ring (ZED)
  private continuousFlowAngle = 0;

  // Independent counter-clockwise orbital travel & own-axis spin for Inner Ring (NHIC) around ZED
  private nhicOrbitAngle = INITIAL_NHIC_ORBIT_PHI;
  private nhicSelfSpinAngle = INITIAL_NHIC_SELF_SPIN_PSI;

  // Smooth user drag state (progressive hydraulic resistance on delta, never recursive tanh)
  private dragYaw = 0;
  private dragPitch = 0;
  private dragVelYaw = 0;
  private dragVelPitch = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;

  // Ambient blend weight [0 = user/cinematic owns orientation, 1 = ambient owns orientation]
  private ambientBlend = 1;
  private releaseElapsed = 0;

  // Coupled relative rigid-body dihedral & breathing degrees of freedom
  private relDihedral = 0;
  private relDihedralVel = 0;
  private relRadialExpand = 0;
  private relRadialVel = 0;
  private solverNormalPush = new THREE.Vector3();

  // Smoothed velocity history ring buffer for clean release inertia
  private recentDragSamples: Array<{ dyaw: number; dpitch: number; dt: number }> = [];

  // Reusable scratch objects to prevent GC pressure at 120Hz
  private readonly matOuter = new THREE.Matrix4();
  private readonly matInner = new THREE.Matrix4();
  private readonly quatOuter = new THREE.Quaternion();
  private readonly quatInner = new THREE.Quaternion();
  private readonly posOuter = new THREE.Vector3();
  private readonly posInner = new THREE.Vector3();
  private readonly unitScale = new THREE.Vector3(1, 1, 1);
  private readonly eulerTmp = new THREE.Euler(0, 0, 0, "XYZ");
  private readonly groupEulerTmp = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly localInnerPosTmp = new THREE.Vector3();
  private readonly localInnerQuatTmp = new THREE.Quaternion();

  private accumulator = 0;
  private lastClearance = 0.168;
  private lastContactImpulse = 0;

  constructor(cadSpec: SculptureCADSpecification = SCULPTURE_CAD_SPEC) {
    this.outerSpec = cadSpec.outer;
    this.innerSpec = cadSpec.inner;
    this.localChainOuter = buildRingCapsuleChain(this.outerSpec);
    this.localChainInner = buildRingCapsuleChain(this.innerSpec);
    this.scratchOuter = this.localChainOuter.map(() => new THREE.Vector3());
    this.scratchInner = this.localChainInner.map(() => new THREE.Vector3());

    this.composeOuterPose(0, 0, 0, this.quatOuter, this.posOuter);
    this.composeInnerPose(
      this.quatOuter,
      this.posOuter,
      0,
      0,
      this.quatInner,
      this.posInner
    );
  }

  /**
   * Snaps the sculpture silently to its initial opening choreography pose on Frame 0
   * (while studio lights are dark) so the website entrance starts with zero snap/jump.
   */
  public snapToInitialPose(
    yaw: number,
    pitch: number,
    ringSpreadZ: number,
    ringTiltDelta: number
  ): void {
    this.ambientBlend = 0;
    this.continuousFlowAngle = 0;
    this.nhicOrbitAngle = INITIAL_NHIC_ORBIT_PHI;
    this.nhicSelfSpinAngle = INITIAL_NHIC_SELF_SPIN_PSI;
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.dragVelYaw = 0;
    this.dragVelPitch = 0;
    this.relDihedral = Math.abs(ringTiltDelta) * 0.55;
    this.relDihedralVel = 0;
    this.relRadialExpand = Math.max(0, ringSpreadZ);
    this.relRadialVel = 0;
    this.solverNormalPush.set(0, 0, 0);

    this.groupEulerTmp.set(pitch, yaw, 0, "YXZ");
    this.currentGroupQuat.setFromEuler(this.groupEulerTmp);
    this.targetGroupQuat.copy(this.currentGroupQuat);
    this.groupPosition.set(0, 0, 0);

    this.composeOuterPose(0, this.relDihedral, this.relRadialExpand, this.quatOuter, this.posOuter);
    this.composeInnerPose(
      this.quatOuter,
      this.posOuter,
      this.relDihedral,
      this.relRadialExpand,
      this.quatInner,
      this.posInner
    );
  }

  /**
   * Called on pointerdown — cleanly hands ownership to user drag without jumps.
   */
  public beginGrab(): void {
    this.dragVelYaw = 0;
    this.dragVelPitch = 0;
    this.recentDragSamples.length = 0;
    this.releaseElapsed = 0;
  }

  /**
   * Applies incremental pointer drag with progressive resistance near rotational boundaries.
   * Pushing INTO the limit smoothly decelerates to zero; pulling AWAY has full responsiveness.
   */
  public applyDragDelta(dxPixels: number, dyPixels: number, dtSec: number): void {
    const sensitivity = 0.0054;
    const rawDYaw = THREE.MathUtils.clamp(dxPixels * sensitivity, -0.32, 0.32);
    const rawDPitch = THREE.MathUtils.clamp(dyPixels * sensitivity, -0.26, 0.26);

    const yawProgress = Math.min(1, Math.abs(this.dragYaw) / MAX_DRAG_YAW);
    const pushingYawLimit =
      Math.sign(rawDYaw) === Math.sign(this.dragYaw) && this.dragYaw !== 0;
    const yawResistance = pushingYawLimit ? Math.pow(1 - yawProgress, 1.65) : 1.0;

    const pitchProgress = Math.min(1, Math.abs(this.dragPitch) / MAX_DRAG_PITCH);
    const pushingPitchLimit =
      Math.sign(rawDPitch) === Math.sign(this.dragPitch) && this.dragPitch !== 0;
    const pitchResistance = pushingPitchLimit
      ? Math.pow(1 - pitchProgress, 1.85)
      : 1.0;

    const appliedDYaw = rawDYaw * yawResistance;
    const appliedDPitch = rawDPitch * pitchResistance;

    this.dragYaw = THREE.MathUtils.clamp(
      this.dragYaw + appliedDYaw,
      -MAX_DRAG_YAW,
      MAX_DRAG_YAW
    );
    this.dragPitch = THREE.MathUtils.clamp(
      this.dragPitch + appliedDPitch,
      -MAX_DRAG_PITCH,
      MAX_DRAG_PITCH
    );

    // Subtle weighted inertial dihedral shimmer while rotating the rings
    this.relDihedralVel = THREE.MathUtils.clamp(
      this.relDihedralVel + Math.abs(appliedDYaw) * 0.45,
      -0.8,
      0.8
    );

    const safeDt = Math.max(0.004, Math.min(0.05, dtSec));
    this.recentDragSamples.push({
      dyaw: appliedDYaw,
      dpitch: appliedDPitch,
      dt: safeDt,
    });
    if (this.recentDragSamples.length > 5) {
      this.recentDragSamples.shift();
    }
  }

  /**
   * Called on pointerup / pointercancel — computes smooth, bounded inertial release velocity.
   */
  public releaseGrab(): void {
    this.releaseElapsed = 0;

    if (this.recentDragSamples.length === 0) {
      this.dragVelYaw = 0;
      this.dragVelPitch = 0;
      return;
    }

    let sumYaw = 0;
    let sumPitch = 0;
    let sumDt = 0;
    for (let i = 0; i < this.recentDragSamples.length; i++) {
      sumYaw += this.recentDragSamples[i].dyaw;
      sumPitch += this.recentDragSamples[i].dpitch;
      sumDt += this.recentDragSamples[i].dt;
    }

    const avgYawVel = sumDt > 0 ? sumYaw / sumDt : 0;
    const avgPitchVel = sumDt > 0 ? sumPitch / sumDt : 0;

    this.dragVelYaw = THREE.MathUtils.clamp(
      avgYawVel * 0.58,
      -MAX_ANGULAR_VEL,
      MAX_ANGULAR_VEL
    );
    this.dragVelPitch = THREE.MathUtils.clamp(
      avgPitchVel * 0.45,
      -MAX_ANGULAR_VEL * 0.7,
      MAX_ANGULAR_VEL * 0.7
    );
    this.recentDragSamples.length = 0;
  }

  /**
   * Cleanly zeroes accumulated user velocities when transitioning into or out of
   * cinematic evolution / replay sequences so the sculpture never snaps or pops.
   */
  public resetInteractionVelocities(): void {
    this.dragVelYaw = 0;
    this.dragVelPitch = 0;
    this.relDihedralVel = 0;
    this.relRadialVel = 0;
    this.recentDragSamples.length = 0;
  }

  public isSettledInAmbient(): boolean {
    return (
      Math.abs(this.dragYaw) < 0.008 &&
      Math.abs(this.dragPitch) < 0.008 &&
      Math.abs(this.dragVelYaw) < 0.01 &&
      Math.abs(this.dragVelPitch) < 0.01
    );
  }

  /**
   * Composes Outer Ring (ZED) pose around its exact Option IV CAD equilibrium.
   */
  private composeOuterPose(
    inPlaneBreath: number,
    dihedralOpen: number,
    radialBreath: number,
    outQuat: THREE.Quaternion,
    outPos: THREE.Vector3
  ): void {
    const eq = this.outerSpec.equilibrium;
    this.eulerTmp.set(
      eq.rotationRad[0] + dihedralOpen * 0.45,
      eq.rotationRad[1] - dihedralOpen * 0.55,
      eq.rotationRad[2] + inPlaneBreath,
      "XYZ"
    );
    outQuat.setFromEuler(this.eulerTmp);

    const spread = radialBreath * 0.14;
    outPos.set(
      eq.position[0] - spread * 0.45 + this.solverNormalPush.x * 0.45,
      eq.position[1] + spread * 0.35 + this.solverNormalPush.y * 0.45,
      eq.position[2] - spread * 0.35 + this.solverNormalPush.z * 0.45
    );
  }

  /**
   * Composes Inner Ring (NHIC) pose orbiting counter-clockwise 360° around Outer Ring (ZED)'s
   * ring track while spinning smoothly around its own oval axis, transformed cleanly into
   * sculptureGroup space.
   */
  private composeInnerPose(
    outerQuat: THREE.Quaternion,
    outerPos: THREE.Vector3,
    dihedralOpen: number,
    radialBreath: number,
    outQuat: THREE.Quaternion,
    outPos: THREE.Vector3
  ): void {
    computeInnerRingOrbitInOuterFrame(
      this.outerSpec,
      this.innerSpec,
      this.nhicOrbitAngle,
      this.nhicSelfSpinAngle,
      dihedralOpen,
      radialBreath,
      this.localInnerPosTmp,
      this.localInnerQuatTmp
    );

    outPos
      .copy(this.localInnerPosTmp)
      .applyQuaternion(outerQuat)
      .add(outerPos);
    outPos.x -= this.solverNormalPush.x * 0.55;
    outPos.y -= this.solverNormalPush.y * 0.55;
    outPos.z -= this.solverNormalPush.z * 0.55;

    outQuat.multiplyQuaternions(outerQuat, this.localInnerQuatTmp);
  }

  /**
   * Advances the physics engine using fixed 120Hz substeps with exact unequal
   * compound-capsule collision enforcement (40×36 segments).
   */
  public step(input: SculpturePhysicsStepInput): SculpturePhysicsOutput {
    const clampedDt = Math.min(0.05, Math.max(0.0005, input.dt));
    this.accumulator += clampedDt;

    let steps = 0;
    this.lastContactImpulse = 0;

    while (this.accumulator >= FIXED_SUBSTEP && steps < MAX_SUBSTEPS) {
      this.stepSubstep(FIXED_SUBSTEP, input);
      this.accumulator -= FIXED_SUBSTEP;
      steps++;
    }

    if (steps === 0) {
      this.stepSubstep(clampedDt, input);
      this.accumulator = 0;
    }

    const normalizedNhicOrbit =
      ((this.nhicOrbitAngle % TWO_PI) + TWO_PI) % TWO_PI;

    return {
      groupQuaternion: this.currentGroupQuat,
      groupPosition: this.groupPosition,
      ringA: { quaternion: this.quatOuter, position: this.posOuter },
      ringB: { quaternion: this.quatInner, position: this.posInner },
      flowAngleRad: this.continuousFlowAngle,
      nhicOrbitAngleRad: normalizedNhicOrbit,
      minSurfaceClearance: this.lastClearance,
      contactImpulseStrength: this.lastContactImpulse,
    };
  }

  private stepSubstep(dt: number, input: SculpturePhysicsStepInput): void {
    const { state } = input;
    const isUserHolding = state === "grabbed" || state === "dragging";
    const isCinematic =
      state === "entrance" ||
      state === "evolution-prep" ||
      state === "evolving" ||
      state === "replay-rewind";

    // Smooth pointer parallax interpolation (fades smoothly to 0 when grabbing or during cinematics)
    const desiredPtrX = state === "ambient" ? input.pointerX : 0;
    const desiredPtrY = state === "ambient" ? input.pointerY : 0;
    const ptrAlpha = 1 - Math.exp(-4.5 * dt);
    this.smoothPointerX += (desiredPtrX - this.smoothPointerX) * ptrAlpha;
    this.smoothPointerY += (desiredPtrY - this.smoothPointerY) * ptrAlpha;

    // Smoothly blend ambient authority out while grabbing/evolving, and glide back cleanly
    const targetAmbientBlend = isUserHolding || isCinematic ? 0 : 1;
    const blendRate = isUserHolding
      ? 6.5
      : isCinematic
        ? 3.8
        : state === "returning-to-ambient"
          ? 0.95
          : 1.25;
    this.ambientBlend +=
      (targetAmbientBlend - this.ambientBlend) * (1 - Math.exp(-blendRate * dt));

    // Handle released inertial coasting and critically-damped return toward resting CAD view
    if (state === "released" || state === "returning-to-ambient" || state === "ambient") {
      this.releaseElapsed += dt;

      const yawProgress = Math.min(1, Math.abs(this.dragYaw) / MAX_DRAG_YAW);
      const pitchProgress = Math.min(1, Math.abs(this.dragPitch) / MAX_DRAG_PITCH);

      const yawNearWall =
        Math.sign(this.dragVelYaw) === Math.sign(this.dragYaw) && yawProgress > 0.72;
      const pitchNearWall =
        Math.sign(this.dragVelPitch) === Math.sign(this.dragPitch) &&
        pitchProgress > 0.72;

      const yawDamp = yawNearWall ? 9.5 : 3.2;
      const pitchDamp = pitchNearWall ? 9.5 : 3.6;

      this.dragYaw = THREE.MathUtils.clamp(
        this.dragYaw + this.dragVelYaw * dt,
        -MAX_DRAG_YAW,
        MAX_DRAG_YAW
      );
      this.dragPitch = THREE.MathUtils.clamp(
        this.dragPitch + this.dragVelPitch * dt,
        -MAX_DRAG_PITCH,
        MAX_DRAG_PITCH
      );

      this.dragVelYaw *= Math.exp(-yawDamp * dt);
      this.dragVelPitch *= Math.exp(-pitchDamp * dt);

      if (this.releaseElapsed > 0.75) {
        const returnAlpha = 1 - Math.exp(-1.1 * dt);
        this.dragYaw *= 1 - returnAlpha;
        this.dragPitch *= 1 - returnAlpha;
      }
    } else if (isCinematic) {
      const clearAlpha = 1 - Math.exp(-4.2 * dt);
      this.dragYaw *= 1 - clearAlpha;
      this.dragPitch *= 1 - clearAlpha;
      this.dragVelYaw = 0;
      this.dragVelPitch = 0;
    }

    // Counter-Rotating Dual-Orbit Kinematics matching the Blueprint Motion Diagram:
    // 1. Outer Ring (ZED): steady clockwise orbital flow (-Z roll: top -> right).
    // 2. Inner Ring (NHIC): independent counter-clockwise 360° orbit along ZED's ring track
    //    plus smooth counter-clockwise own-axis spin (local CCW speed exceeds ZED's CW roll so
    //    NHIC also orbits unmistakably counter-clockwise in screen space).
    const motionFactor = Math.max(0.5, input.motionScale);
    const clockwiseFlowSpeed =
      (0.24 + input.orbitSpeed * 0.22) * motionFactor;
    this.continuousFlowAngle =
      (this.continuousFlowAngle + dt * clockwiseFlowSpeed * this.ambientBlend) %
      TWO_PI;

    const nhicOrbitSpeed =
      (0.58 + input.orbitSpeed * 0.36) * motionFactor;
    const nhicSelfSpinSpeed =
      (0.30 + input.orbitSpeed * 0.20) * motionFactor;
    this.nhicOrbitAngle =
      (((this.nhicOrbitAngle + dt * nhicOrbitSpeed * this.ambientBlend) % TWO_PI) +
        TWO_PI) %
      TWO_PI;
    this.nhicSelfSpinAngle =
      (((this.nhicSelfSpinAngle + dt * nhicSelfSpinSpeed * this.ambientBlend) % TWO_PI) +
        TWO_PI) %
      TWO_PI;

    // Subtle synchronized 3D studio precession so light sweeps cleanly across the chamfered bevels
    const ambYaw =
      (Math.sin(input.ambientPhase * input.orbitSpeed * 1.45) *
        Math.min(0.22, input.yawAmplitude * 0.36) +
        Math.sin(input.ambientPhase * input.orbitSpeed * 0.65) * 0.06) *
      this.ambientBlend;
    const ambPitch =
      (Math.cos(input.ambientPhase * input.orbitSpeed * 1.2) *
        Math.min(0.12, input.pitchAmplitude * 0.48) +
        Math.sin(input.ambientPhase * input.orbitSpeed * 0.52) * 0.03) *
      this.ambientBlend;

    const totalYaw =
      ambYaw +
      this.smoothPointerX * 0.16 +
      this.dragYaw +
      input.cinematicGroupYaw;
    const totalPitch =
      ambPitch -
      this.smoothPointerY * 0.12 +
      this.dragPitch +
      input.cinematicGroupPitch;

    this.groupEulerTmp.set(totalPitch, totalYaw, -this.continuousFlowAngle, "YXZ");
    this.targetGroupQuat.setFromEuler(this.groupEulerTmp);

    const slerpStiffness = isUserHolding
      ? 18.0
      : state === "returning-to-ambient"
        ? 4.6
        : isCinematic
          ? 9.5
          : 7.2;
    this.currentGroupQuat.slerp(
      this.targetGroupQuat,
      1 - Math.exp(-slerpStiffness * dt)
    );

    // Smooth vertical levitation suspension
    const targetY =
      Math.sin(input.ambientPhase * 0.85) *
      input.floatAmplitude *
      input.motionScale *
      this.ambientBlend;
    this.groupPosition.y +=
      (targetY - this.groupPosition.y) * (1 - Math.exp(-6.0 * dt));

    // --- Coupled Rigid-Body Outer (NHIC) & Inner (ZED) Dynamics + Narrow-Phase Collision ---
    const indPulse = input.ambientPhase * input.independentPulseSpeed * 1.9;
    const desiredInPlane = Math.sin(indPulse) * 0.035 * this.ambientBlend;

    // Dihedral opening increases solid clearance cleanly across both crossings
    const safeCinematicDihedral =
      Math.abs(input.cinematicRingTiltDelta) * 0.55 +
      Math.max(0, input.cinematicRingSpreadZ) * 0.25;
    const desiredDihedral =
      Math.sin(indPulse * 0.72) * 0.035 * this.ambientBlend +
      safeCinematicDihedral;

    // Critically damped angular spring (k = 36, c = 12 -> zeta = 1.0, ZERO ringing)
    const k = 36.0;
    const c = 12.0;
    const accD = k * (desiredDihedral - this.relDihedral) - c * this.relDihedralVel;
    this.relDihedralVel += accD * dt;
    this.relDihedral = THREE.MathUtils.clamp(
      this.relDihedral + this.relDihedralVel * dt,
      -0.06,
      0.34
    );

    // Smooth radial breathing restoring spring during Phase 3-4 physical expansion
    const desiredRadial = Math.max(0, input.cinematicRingSpreadZ);
    const accR =
      42.0 * (desiredRadial - this.relRadialExpand) - 13.0 * this.relRadialVel;
    this.relRadialVel += accR * dt;
    this.relRadialExpand = Math.max(0, this.relRadialExpand + this.relRadialVel * dt);

    // Gently decay any prior contact normal push back to exact CAD equilibrium
    this.solverNormalPush.multiplyScalar(Math.exp(-8.0 * dt));

    this.composeOuterPose(
      desiredInPlane,
      this.relDihedral,
      this.relRadialExpand,
      this.quatOuter,
      this.posOuter
    );
    this.composeInnerPose(
      this.quatOuter,
      this.posOuter,
      this.relDihedral,
      this.relRadialExpand,
      this.quatInner,
      this.posInner
    );

    // Narrow-phase exact solid hollow-ring collision detection (40×36 unequal capsule chains)
    this.matOuter.compose(this.posOuter, this.quatOuter, this.unitScale);
    this.matInner.compose(this.posInner, this.quatInner, this.unitScale);

    let contact = evaluateHollowRingClearance(
      this.localChainOuter,
      this.localChainInner,
      this.matOuter,
      this.matInner,
      this.outerSpec.collisionRadius,
      this.innerSpec.collisionRadius,
      this.scratchOuter,
      this.scratchInner
    );
    this.lastClearance = contact.minSurfaceClearance;

    const safetyMargin = 0.06;
    let solverIter = 0;
    while (contact.minSurfaceClearance < safetyMargin && solverIter < 8) {
      const penetration = safetyMargin - contact.minSurfaceClearance;
      this.lastContactImpulse = Math.min(1, penetration * 8);

      // Open mutual dihedral and apply minimal contact-normal separation if ever needed
      this.relDihedral = Math.min(0.36, this.relDihedral + Math.max(0.02, penetration * 0.3));
      this.relDihedralVel = Math.max(0, this.relDihedralVel * 0.4);
      this.solverNormalPush.addScaledVector(
        contact.normalInnerToOuter,
        penetration * 0.65
      );

      this.composeOuterPose(
        desiredInPlane,
        this.relDihedral,
        this.relRadialExpand,
        this.quatOuter,
        this.posOuter
      );
      this.composeInnerPose(
        this.quatOuter,
        this.posOuter,
        this.relDihedral,
        this.relRadialExpand,
        this.quatInner,
        this.posInner
      );

      this.matOuter.compose(this.posOuter, this.quatOuter, this.unitScale);
      this.matInner.compose(this.posInner, this.quatInner, this.unitScale);

      contact = evaluateHollowRingClearance(
        this.localChainOuter,
        this.localChainInner,
        this.matOuter,
        this.matInner,
        this.outerSpec.collisionRadius,
        this.innerSpec.collisionRadius,
        this.scratchOuter,
        this.scratchInner
      );
      this.lastClearance = contact.minSurfaceClearance;
      solverIter++;
    }
  }
}
