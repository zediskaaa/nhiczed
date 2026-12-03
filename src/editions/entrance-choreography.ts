export const ENTRANCE_TIMING = {
  /** Total initial product-reveal entrance duration (seconds). */
  DURATION_SEC: 3.0,
  /** Condensed calm entrance duration when prefers-reduced-motion is enabled. */
  REDUCED_DURATION_SEC: 0.75,
  /** Normalized progress (~2.16s) when staggered HUD entrance begins as rings settle. */
  HUD_REVEAL_NORM: 0.72,
} as const;

export interface EntranceFrameState {
  /** Overall normalized entrance progress [0..1]. */
  progress: number;
  /** Dark studio opening veil opacity (0.76 -> 0.0). */
  darknessVeil: number;
  /** Rim light emerges first to carve metallic silhouettes out of darkness [0..1.08]. */
  rimLightFactor: number;
  /** Key studio softbox ramp [0..1]. */
  keyLightFactor: number;
  /** Ambient fill light ramp [0..1]. */
  fillLightFactor: number;
  /** Pointer highlight ramp [0..1]. */
  pointerLightFactor: number;
  /** Environment reflection map intensity multiplier [0..1]. */
  envMapFactor: number;
  /** Studio center aura emergence [0..1]. */
  atmosphereFactor: number;
  /** Grounded contact shadow emergence [0..1]. */
  shadowFactor: number;
  /** Coordinated sculpture yaw offset converging smoothly to exact 0 rad. */
  groupYaw: number;
  /** Coordinated sculpture pitch offset converging smoothly to exact 0 rad. */
  groupPitch: number;
  /** Collision-safe symmetric dihedral ring spread converging to 0. */
  ringSpreadZ: number;
  /** Independent ring counter-tilt converging smoothly to 0. */
  ringTiltDelta: number;
  /** Subtle sculptural depth arrival scale (0.89 -> 1.0). */
  sculptureScale: number;
  /** Refined camera approach offset (+1.12 -> 0.0). */
  cameraDollyZ: number;
  /** Directional studio grazing light sweep across the current material (-1 when inactive). */
  revealSweep: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function easeOutQuart(u: number): number {
  const c = Math.min(1, Math.max(0, u));
  return 1 - Math.pow(1 - c, 4);
}

/**
 * Evaluates a single continuous frame of the ~3.0-second luxury website entrance reveal.
 * All geometry motion routes strictly through the collision-safe dihedral & quaternion
 * channels of InterlockedSculpturePhysics and settles to exact equilibrium (0 offsets)
 * before handing off seamlessly into ambient motion and drag interaction.
 */
export function evaluateEntranceFrame(
  tNorm: number,
  reducedMotion = false
): EntranceFrameState {
  const t = Math.min(1, Math.max(0, tNorm));

  if (reducedMotion) {
    const fade = smootherstep(0.0, 0.85, t);
    return {
      progress: t,
      darknessVeil: (1 - fade) * 0.65,
      rimLightFactor: 0.2 + fade * 0.8,
      keyLightFactor: 0.15 + fade * 0.85,
      fillLightFactor: 0.2 + fade * 0.8,
      pointerLightFactor: fade,
      envMapFactor: 0.25 + fade * 0.75,
      atmosphereFactor: fade,
      shadowFactor: fade,
      groupYaw: 0,
      groupPitch: 0,
      ringSpreadZ: 0,
      ringTiltDelta: 0,
      sculptureScale: 0.97 + fade * 0.03,
      cameraDollyZ: (1 - fade) * 0.25,
      revealSweep: -1,
    };
  }

  // Phase 1 (0.00 -> 0.28): Dark studio opening — rim light carves metallic silhouettes first
  const darknessVeil = (1 - smootherstep(0.0, 0.3, t)) * 0.78;
  const rimLead = smootherstep(0.02, 0.34, t);
  const rimPeakGlow = Math.sin(smoothstep(0.14, 0.56, t) * Math.PI) * 0.14;
  const rimLightFactor = 0.04 + rimLead * 0.96 + rimPeakGlow;

  const keyLightFactor = 0.02 + smootherstep(0.12, 0.58, t) * 0.98;
  const fillLightFactor = 0.04 + smootherstep(0.16, 0.62, t) * 0.96;
  const pointerLightFactor = smootherstep(0.28, 0.76, t);
  const envMapFactor = 0.08 + smootherstep(0.06, 0.6, t) * 0.92;
  const atmosphereFactor = smootherstep(0.14, 0.7, t);
  const shadowFactor = smootherstep(0.22, 0.72, t);

  // Phase 2 (0.04 -> 0.84): Coordinated collision-safe twin-ring choreography into poised interlock
  const yawProgress = easeOutQuart(smoothstep(0.02, 0.86, t));
  const pitchProgress = smootherstep(0.04, 0.82, t);
  const spreadProgress = smootherstep(0.06, 0.78, t);
  const tiltProgress = smootherstep(0.06, 0.8, t);

  const groupYaw = -0.76 * (1 - yawProgress);
  const groupPitch = 0.24 * (1 - pitchProgress);
  const ringSpreadZ = 0.22 * (1 - spreadProgress);
  const ringTiltDelta = 0.16 * (1 - tiltProgress);

  // Subtle architectural camera approach & scale settlement (zero bounce, zero shake)
  const scaleProgress = easeOutQuart(smoothstep(0.0, 0.72, t));
  const dollyProgress = easeOutQuart(smoothstep(0.0, 0.84, t));
  const sculptureScale = 0.89 + scaleProgress * 0.11;
  const cameraDollyZ = 1.12 * (1 - dollyProgress);

  // Phase 3 (0.54 -> 0.84): Refined directional metallic reflection sweep across current material
  const revealSweep =
    t >= 0.54 && t <= 0.84 ? -0.52 + smoothstep(0.54, 0.84, t) * 2.1 : -1;

  return {
    progress: t,
    darknessVeil,
    rimLightFactor,
    keyLightFactor,
    fillLightFactor,
    pointerLightFactor,
    envMapFactor,
    atmosphereFactor,
    shadowFactor,
    groupYaw,
    groupPitch,
    ringSpreadZ,
    ringTiltDelta,
    sculptureScale,
    cameraDollyZ,
    revealSweep,
  };
}
