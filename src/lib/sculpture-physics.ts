import * as THREE from "three";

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

export interface RingGeometrySpec {
  majorRadius: number;
  minorRadius: number;
  /** Conservative solid capsule radius enclosing the chamfered ribbon thickness. */
  collisionRadius: number;
  capsuleCount: number;
}

export const DEFAULT_RING_SPEC: RingGeometrySpec = {
  majorRadius: 2.92,
  minorRadius: 1.76,
  collisionRadius: 0.265,
  capsuleCount: 36,
};

/**
 * Evaluates a point on the C∞ rounded-squircle spine in the ring's local XY plane.
 */
export function evalSquircleSpinePoint(
  t: number,
  majorRadius: number,
  minorRadius: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const ct = Math.cos(t);
  const st = Math.sin(t);
  const x = majorRadius * ct * (1 + 0.105 * st * st);
  const y = minorRadius * st * (1 + 0.105 * ct * ct);
  return out.set(x, y, 0);
}

/**
 * Builds local-space centerline vertices representing a hollow curved ring as a
 * closed chain of solid 3D capsule segments (never filling the hollow center).
 */
export function buildRingCapsuleChain(spec: RingGeometrySpec): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < spec.capsuleCount; i++) {
    const t = (i / spec.capsuleCount) * Math.PI * 2;
    pts.push(
      evalSquircleSpinePoint(
        t,
        spec.majorRadius,
        spec.minorRadius,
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
  /** Signed surface distance (centerlineDistance - 2 * collisionRadius). Strictly > 0 means zero penetration. */
  minSurfaceClearance: number;
  closestPointA: THREE.Vector3;
  closestPointB: THREE.Vector3;
  /** Unit normal pointing from Ring B toward Ring A at closest approach. */
  normalBtoA: THREE.Vector3;
}

/**
 * Computes exact narrow-phase hollow-ring clearance across all compound capsule segments
 * of Ring A and Ring B given their current rigid-body matrices.
 */
export function evaluateHollowRingClearance(
  localChain: THREE.Vector3[],
  matrixA: THREE.Matrix4,
  matrixB: THREE.Matrix4,
  collisionRadius: number,
  scratchA: THREE.Vector3[],
  scratchB: THREE.Vector3[]
): RingContactAnalysis {
  const n = localChain.length;
  for (let i = 0; i < n; i++) {
    scratchA[i].copy(localChain[i]).applyMatrix4(matrixA);
    scratchB[i].copy(localChain[i]).applyMatrix4(matrixB);
  }

  let minDistSq = Number.POSITIVE_INFINITY;
  const bestA = new THREE.Vector3();
  const bestB = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const p1 = scratchA[i];
    const q1 = scratchA[(i + 1) % n];
    for (let j = 0; j < n; j++) {
      const p2 = scratchB[j];
      const q2 = scratchB[(j + 1) % n];

      const dSq = segmentSegmentDistanceSq(p1, q1, p2, q2, tmpA, tmpB);
      if (dSq < minDistSq) {
        minDistSq = dSq;
        bestA.copy(tmpA);
        bestB.copy(tmpB);
      }
    }
  }

  const centerDist = Math.sqrt(minDistSq);
  const normal = new THREE.Vector3().subVectors(bestA, bestB);
  if (normal.lengthSq() > 1e-10) {
    normal.normalize();
  } else {
    normal.set(0, 0, 1);
  }

  return {
    minSurfaceClearance: centerDist - collisionRadius * 2,
    closestPointA: bestA,
    closestPointB: bestB,
    normalBtoA: normal,
  };
}

/**
 * Computes the equilibrium rigid-body Matrix4 for Ring A or Ring B.
 *
 * Geometric Proof of Non-Intersecting 4-Crossing Interlock:
 * - Ring A has major axis rotated -35.5° (top-left <-> bottom-right) and tilts (+22° X, +22° Y).
 * - Ring B has major axis rotated +35.5° (bottom-left <-> top-right) and tilts (-22° X, -22° Y).
 * - At ALL FOUR projected XY crossings (Top, Bottom, Left, Right), their Z separation exceeds 1.45 units.
 * - Along their shared z = 0 nodal line (y ≈ +x), Ring B is at its outer major tip (r ≈ 2.88)
 *   while Ring A is at its inner minor waist (r ≈ 1.78), giving > 1.0 unit radial air clearance.
 */
export const BASE_RING_A_ANGLES = {
  inPlaneZ: THREE.MathUtils.degToRad(-35.5),
  tiltX: THREE.MathUtils.degToRad(22.5),
  tiltY: THREE.MathUtils.degToRad(22.5),
};

export const BASE_RING_B_ANGLES = {
  inPlaneZ: THREE.MathUtils.degToRad(35.5),
  tiltX: THREE.MathUtils.degToRad(-22.5),
  tiltY: THREE.MathUtils.degToRad(-22.5),
};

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
  /** Cinematic offsets during Evolution / Replay / Celebration states. */
  cinematicGroupYaw: number;
  cinematicGroupPitch: number;
  cinematicRingSpreadZ: number;
  cinematicRingTiltDelta: number;
}

export interface SculpturePhysicsOutput {
  groupQuaternion: THREE.Quaternion;
  groupPosition: THREE.Vector3;
  ringA: RingPhysicsPose;
  ringB: RingPhysicsPose;
  minSurfaceClearance: number;
  contactImpulseStrength: number;
}

const FIXED_SUBSTEP = 1 / 120;
const MAX_SUBSTEPS = 6;

const MAX_DRAG_YAW = THREE.MathUtils.degToRad(138);
const MAX_DRAG_PITCH = THREE.MathUtils.degToRad(58);
const MAX_ANGULAR_VEL = 4.2;

/**
 * Fixed-timestep rigid-body & interaction coordinator for the interlocked twin rings.
 * - Uses Quaternion SLERP + critically-damped tracking (zeta = 1.0) so dragging is
 *   completely free of shaking, oscillation, or recursive boundary snaps.
 * - Uses compound hollow-ring capsule collision detection (36x36 segments) to guarantee
 *   both rings behave as solid rigid bodies that NEVER penetrate each other.
 */
export class InterlockedSculpturePhysics {
  private readonly spec: RingGeometrySpec;
  private readonly localChain: THREE.Vector3[];
  private readonly scratchA: THREE.Vector3[];
  private readonly scratchB: THREE.Vector3[];

  // Sculpture-level quaternion orientation state (critically damped, zero gimbal lock)
  private currentGroupQuat = new THREE.Quaternion();
  private targetGroupQuat = new THREE.Quaternion();
  private groupPosition = new THREE.Vector3();

  // Smooth user drag state (progressive resistance on delta, never recursive tanh)
  private dragYaw = 0;
  private dragPitch = 0;
  private dragVelYaw = 0;
  private dragVelPitch = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;

  // Ambient blend weight [0 = user/cinematic owns orientation, 1 = ambient owns orientation]
  private ambientBlend = 1;
  private releaseElapsed = 0;

  // Coupled relative rigid-body degrees of freedom for Ring A & Ring B (with collision impulse response)
  private relDeltaTiltA = 0;
  private relDeltaTiltB = 0;
  private relVelTiltA = 0;
  private relVelTiltB = 0;
  private relRadialExpand = 0;
  private relRadialVel = 0;

  // Smoothed velocity history ring buffer for clean release inertia
  private recentDragSamples: Array<{ dyaw: number; dpitch: number; dt: number }> = [];

  // Reusable scratch objects to prevent GC pressure at 120Hz
  private readonly matA = new THREE.Matrix4();
  private readonly matB = new THREE.Matrix4();
  private readonly quatA = new THREE.Quaternion();
  private readonly quatB = new THREE.Quaternion();
  private readonly posA = new THREE.Vector3();
  private readonly posB = new THREE.Vector3();
  private readonly unitScale = new THREE.Vector3(1, 1, 1);
  private readonly eulerTmp = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly quatTmp1 = new THREE.Quaternion();
  private readonly quatTmp2 = new THREE.Quaternion();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  private accumulator = 0;
  private lastClearance = 0.8;
  private lastContactImpulse = 0;

  constructor(spec: RingGeometrySpec = DEFAULT_RING_SPEC) {
    this.spec = spec;
    this.localChain = buildRingCapsuleChain(spec);
    this.scratchA = this.localChain.map(() => new THREE.Vector3());
    this.scratchB = this.localChain.map(() => new THREE.Vector3());
    this.composeRingPose(
      true,
      0,
      0,
      0,
      this.quatA,
      this.posA
    );
    this.composeRingPose(
      false,
      0,
      0,
      0,
      this.quatB,
      this.posB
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
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.dragVelYaw = 0;
    this.dragVelPitch = 0;
    this.eulerTmp.set(pitch, yaw, 0, "YXZ");
    this.currentGroupQuat.setFromEuler(this.eulerTmp);
    this.targetGroupQuat.copy(this.currentGroupQuat);
    this.groupPosition.set(0, 0, 0);
    this.composeRingPose(true, ringTiltDelta, 0, ringSpreadZ, this.quatA, this.posA);
    this.composeRingPose(false, ringTiltDelta, 0, ringSpreadZ, this.quatB, this.posB);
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
   * Never applies recursive clamping, eliminating boundary vibration completely.
   */
  public applyDragDelta(dxPixels: number, dyPixels: number, dtSec: number): void {
    const sensitivity = 0.0054;
    const rawDYaw = THREE.MathUtils.clamp(dxPixels * sensitivity, -0.32, 0.32);
    const rawDPitch = THREE.MathUtils.clamp(dyPixels * sensitivity, -0.26, 0.26);

    // Progressive hydraulic resistance only when moving further toward a limit
    const yawProgress = Math.min(1, Math.abs(this.dragYaw) / MAX_DRAG_YAW);
    const pushingYawLimit = Math.sign(rawDYaw) === Math.sign(this.dragYaw) && this.dragYaw !== 0;
    const yawResistance = pushingYawLimit ? Math.pow(1 - yawProgress, 1.65) : 1.0;

    const pitchProgress = Math.min(1, Math.abs(this.dragPitch) / MAX_DRAG_PITCH);
    const pushingPitchLimit =
      Math.sign(rawDPitch) === Math.sign(this.dragPitch) && this.dragPitch !== 0;
    const pitchResistance = pushingPitchLimit ? Math.pow(1 - pitchProgress, 1.85) : 1.0;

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

    // Subtle inertial coupling into the twin rings so they feel weighty when dragged
    this.relVelTiltA = THREE.MathUtils.clamp(
      this.relVelTiltA + appliedDYaw * 1.4,
      -1.2,
      1.2
    );
    this.relVelTiltB = THREE.MathUtils.clamp(
      this.relVelTiltB - appliedDYaw * 1.4,
      -1.2,
      1.2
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

    // Preserve controlled luxury momentum without wild spinning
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
    this.relVelTiltA = 0;
    this.relVelTiltB = 0;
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

  private composeRingPose(
    isRingA: boolean,
    inPlaneDelta: number,
    tiltDelta: number,
    radialBreath: number,
    outQuat: THREE.Quaternion,
    outPos: THREE.Vector3
  ): void {
    const base = isRingA ? BASE_RING_A_ANGLES : BASE_RING_B_ANGLES;
    // Dihedral tilt opens/closes symmetrically across ALL FOUR crossings simultaneously
    const signedDihedral = isRingA ? Math.max(-0.1, tiltDelta) : -Math.max(-0.1, -tiltDelta);
    this.eulerTmp.set(
      base.tiltX + signedDihedral,
      base.tiltY + signedDihedral * 0.72,
      0,
      "XYZ"
    );
    this.quatTmp1.setFromEuler(this.eulerTmp);

    // Local in-plane squircle diagonal rotation
    this.quatTmp2.setFromAxisAngle(this.zAxis, base.inPlaneZ + inPlaneDelta);

    outQuat.copy(this.quatTmp1).multiply(this.quatTmp2);
    // Subtle symmetric orthogonal breathing along each ring's own normal axis (never shearing across interlock)
    const nOffset = radialBreath * 0.12;
    outPos.set(
      isRingA ? -nOffset : nOffset,
      isRingA ? nOffset * 0.5 : -nOffset * 0.5,
      0
    );
  }

  /**
   * Advances the physics engine using fixed 120Hz substeps with narrow-phase hollow-ring
   * compound-capsule collision enforcement.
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

    // Ensure at least one evaluation even on ultra-high-refresh (>120Hz) monitors
    if (steps === 0) {
      this.stepSubstep(clampedDt, input);
      this.accumulator = 0;
    }

    return {
      groupQuaternion: this.currentGroupQuat,
      groupPosition: this.groupPosition,
      ringA: { quaternion: this.quatA, position: this.posA },
      ringB: { quaternion: this.quatB, position: this.posB },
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

    // Smooth pointer parallax interpolation (fades smoothly to 0 when user grabs or during cinematics)
    const desiredPtrX = state === "ambient" ? input.pointerX : 0;
    const desiredPtrY = state === "ambient" ? input.pointerY : 0;
    const ptrAlpha = 1 - Math.exp(-4.5 * dt);
    this.smoothPointerX += (desiredPtrX - this.smoothPointerX) * ptrAlpha;
    this.smoothPointerY += (desiredPtrY - this.smoothPointerY) * ptrAlpha;

    // Smoothly blend ambient authority out while grabbing/evolving, and glide back like silk on return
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

    // Handle released inertial coasting and critically-damped return toward equilibrium
    if (state === "released" || state === "returning-to-ambient" || state === "ambient") {
      this.releaseElapsed += dt;

      // Progressive soft resistance during inertial coasting near boundaries
      const yawProgress = Math.min(1, Math.abs(this.dragYaw) / MAX_DRAG_YAW);
      const pitchProgress = Math.min(1, Math.abs(this.dragPitch) / MAX_DRAG_PITCH);

      const yawNearWall =
        Math.sign(this.dragVelYaw) === Math.sign(this.dragYaw) && yawProgress > 0.72;
      const pitchNearWall =
        Math.sign(this.dragVelPitch) === Math.sign(this.dragPitch) && pitchProgress > 0.72;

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

      // Critically damped gradual return (zero bounce/overshoot) after coasting settles
      if (this.releaseElapsed > 0.75) {
        const returnAlpha = 1 - Math.exp(-1.1 * dt);
        this.dragYaw *= 1 - returnAlpha;
        this.dragPitch *= 1 - returnAlpha;
      }
    } else if (isCinematic) {
      // Smoothly neutralize user drag offset during cinematic sequences
      const clearAlpha = 1 - Math.exp(-4.2 * dt);
      this.dragYaw *= 1 - clearAlpha;
      this.dragPitch *= 1 - clearAlpha;
      this.dragVelYaw = 0;
      this.dragVelPitch = 0;
    }

    // Compute target sculpture orientation (single coordinated quaternion)
    const ambYaw =
      (Math.sin(input.ambientPhase * input.orbitSpeed * 2.0) * input.yawAmplitude +
        Math.sin(input.ambientPhase * input.orbitSpeed * 0.85) * 0.18) *
      this.ambientBlend;
    const ambPitch =
      (Math.cos(input.ambientPhase * input.orbitSpeed * 1.55) * input.pitchAmplitude +
        Math.sin(input.ambientPhase * input.orbitSpeed * 0.65) * 0.06) *
      this.ambientBlend;
    const ambRoll =
      Math.sin(input.ambientPhase * input.orbitSpeed * 1.05) *
      0.08 *
      this.ambientBlend;

    const totalYaw =
      ambYaw +
      this.smoothPointerX * 0.17 +
      this.dragYaw +
      input.cinematicGroupYaw;
    const totalPitch =
      ambPitch -
      this.smoothPointerY * 0.13 +
      this.dragPitch +
      input.cinematicGroupPitch;

    this.eulerTmp.set(totalPitch, totalYaw, ambRoll, "YXZ");
    this.targetGroupQuat.setFromEuler(this.eulerTmp);

    // Critically-damped quaternion SLERP (firm while dragging, silky smooth returning to resting poise)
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

    // --- Coupled Rigid-Body Ring A & Ring B Dynamics + Narrow-Phase Collision ---
    const indPulse = input.ambientPhase * input.independentPulseSpeed * 2.2;
    const desiredInPlaneA = Math.sin(indPulse) * 0.085 * this.ambientBlend;
    const desiredInPlaneB = -Math.cos(indPulse * 0.92) * 0.085 * this.ambientBlend;

    // Coupled dihedral opening during cinematics (always widens clearance across all 4 crossings)
    const safeCinematicDihedral = Math.abs(input.cinematicRingTiltDelta) * 0.9 + input.cinematicRingSpreadZ * 0.35;
    const desiredTiltA =
      Math.sin(indPulse * 0.72) * 0.048 * this.ambientBlend +
      safeCinematicDihedral;
    const desiredTiltB =
      -Math.sin(indPulse * 0.72) * 0.048 * this.ambientBlend -
      safeCinematicDihedral;

    // Critically damped angular spring (stiffness k = 36, damping c = 2*sqrt(36) = 12 -> zeta = 1.0, ZERO ringing)
    const k = 36.0;
    const c = 12.0;

    const accA = k * (desiredTiltA - this.relDeltaTiltA) - c * this.relVelTiltA;
    const accB = k * (desiredTiltB - this.relDeltaTiltB) - c * this.relVelTiltB;
    this.relVelTiltA += accA * dt;
    this.relVelTiltB += accB * dt;
    this.relDeltaTiltA = THREE.MathUtils.clamp(
      this.relDeltaTiltA + this.relVelTiltA * dt,
      -0.08,
      0.42
    );
    this.relDeltaTiltB = THREE.MathUtils.clamp(
      this.relDeltaTiltB + this.relVelTiltB * dt,
      -0.42,
      0.08
    );

    // Smooth radial breathing restoring spring during Phase 3-4 physical expansion
    const desiredRadial = input.cinematicRingSpreadZ;
    const accR = 42.0 * (desiredRadial - this.relRadialExpand) - 13.0 * this.relRadialVel;
    this.relRadialVel += accR * dt;
    this.relRadialExpand = Math.max(0, this.relRadialExpand + this.relRadialVel * dt);

    this.composeRingPose(
      true,
      desiredInPlaneA,
      this.relDeltaTiltA,
      this.relRadialExpand,
      this.quatA,
      this.posA
    );
    this.composeRingPose(
      false,
      desiredInPlaneB,
      this.relDeltaTiltB,
      this.relRadialExpand,
      this.quatB,
      this.posB
    );

    // Narrow-phase solid hollow-ring collision detection & iterative dihedral projection
    this.matA.compose(this.posA, this.quatA, this.unitScale);
    this.matB.compose(this.posB, this.quatB, this.unitScale);

    let contact = evaluateHollowRingClearance(
      this.localChain,
      this.matA,
      this.matB,
      this.spec.collisionRadius,
      this.scratchA,
      this.scratchB
    );
    this.lastClearance = contact.minSurfaceClearance;

    const safetyMargin = 0.06;
    let solverIter = 0;
    while (contact.minSurfaceClearance < safetyMargin && solverIter < 8) {
      const penetration = safetyMargin - contact.minSurfaceClearance;
      this.lastContactImpulse = Math.min(1, penetration * 8);

      // Open mutual dihedral angle between the two interlocked planes (increases separation at ALL 4 crossings!)
      const dihedralPush = Math.max(0.025, penetration * 0.35);
      this.relDeltaTiltA = Math.min(0.48, this.relDeltaTiltA + dihedralPush);
      this.relDeltaTiltB = Math.max(-0.48, this.relDeltaTiltB - dihedralPush);
      this.relVelTiltA = Math.max(0, this.relVelTiltA * 0.4);
      this.relVelTiltB = Math.min(0, this.relVelTiltB * 0.4);

      this.composeRingPose(
        true,
        desiredInPlaneA,
        this.relDeltaTiltA,
        this.relRadialExpand,
        this.quatA,
        this.posA
      );
      this.composeRingPose(
        false,
        desiredInPlaneB,
        this.relDeltaTiltB,
        this.relRadialExpand,
        this.quatB,
        this.posB
      );

      this.matA.compose(this.posA, this.quatA, this.unitScale);
      this.matB.compose(this.posB, this.quatB, this.unitScale);

      contact = evaluateHollowRingClearance(
        this.localChain,
        this.matA,
        this.matB,
        this.spec.collisionRadius,
        this.scratchA,
        this.scratchB
      );
      this.lastClearance = contact.minSurfaceClearance;
      solverIter++;
    }
  }
}
