"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SculptureWebGL1Fallback } from "@/components/three/SculptureWebGL1Fallback";
import { createBackgroundRipple } from "@/editions/energy-ripple-shader";
import {
  ENTRANCE_TIMING,
  evaluateEntranceFrame,
} from "@/editions/entrance-choreography";
import {
  EVOLUTION_STYLE_MODULES,
  EVOLUTION_TIMING_CONSTANTS,
  IDLE_EVOLUTION_FRAME,
  evaluateRewindFrame,
  type EvolutionFrameKinematics,
} from "@/editions/evolution-choreography";
import { createEvolvablePBRMaterial } from "@/editions/pbr-evolution-shader";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { cinematicAudio } from "@/lib/cinematic-audio";
import { createRingContactShadowRig } from "@/lib/ring-contact-shadow";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  createSculptedRingGeometry,
  createSovereignHaloGeometry,
  evalRingSpinePoint,
} from "@/lib/sculpture-geometry";
import {
  InterlockedSculpturePhysics,
  type SculptureInteractionState,
} from "@/lib/sculpture-physics";
import {
  AdaptiveQualityMonitor,
  buildProfileForTier,
  computeOptimalPixelRatio,
  computeResponsiveHeroCameraZ,
  createCompatibleWebGLRenderer,
  createStudioEnvironmentMapPair,
} from "@/lib/webgl-compat";
import type { CountdownMode } from "@/lib/timepiece-engine";

export interface SculptureSequenceCommand {
  id: number;
  kind: "evolve" | "replay-full" | "snap";
  fromEdition: SculptureEdition;
  toEdition: SculptureEdition;
  styleOverride?: EvolutionStyleId | null;
  /** Optional dev playback speed multiplier (default 1.0, e.g. 0.5 for slow-motion QA). */
  playbackRate?: number;
  /** True when the Celebration Modal should seamlessly open upon reaching Phase 5 Final Reveal. */
  openModalOnReveal?: boolean;
}

export interface RingGlowCommand {
  id: number;
  /** "zed" = Outer Ring (Ø 240 mm, t = 8 mm); "nhic" = Inner Ring (Ø 180 mm, t = 5 mm); "both" = both rings softly in harmony. */
  target: "zed" | "nhic" | "both";
}

export interface IntertwinedRingsSceneProps {
  mode: CountdownMode;
  theme?: "dark" | "light";
  activeEdition: SculptureEdition;
  sequenceCommand: SculptureSequenceCommand | null;
  ringGlowCommand?: RingGlowCommand | null;
  isCelebratingModalOpen: boolean;
  /** Fires once (~2.16s into initial opening) as the rings settle so the HUD enters cleanly. */
  onEntranceHudReady?: () => void;
  /** Fires once (~3.0s) when initial opening finishes handing off to live ambient & drag controls. */
  onEntranceComplete?: () => void;
  /** Fires smoothly after the unobstructed Final Reveal (~96% progress) so Celebration UI enters seamlessly. */
  onRevealReady?: (
    commandId: number,
    kind: SculptureSequenceCommand["kind"],
    openModalOnReveal: boolean
  ) => void;
  onSequenceComplete?: (
    commandId: number,
    kind: SculptureSequenceCommand["kind"]
  ) => void;
}

function createBrushedTitaniumTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, width, height);
    let seed = 4219;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let y = 0; y < height; y++) {
      const shade = Math.floor(114 + nextRand() * 28);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(0, y, width, 1);

      for (let s = 0; s < 3; s++) {
        const x = Math.floor(nextRand() * width);
        const len = Math.floor(40 + nextRand() * 140);
        const streakShade = Math.floor(102 + nextRand() * 52);
        ctx.fillStyle = `rgba(${streakShade}, ${streakShade}, ${streakShade}, 0.45)`;
        ctx.fillRect(x, y, Math.min(len, width - x), 1);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createSoftSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      1,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.35, "rgba(235, 242, 248, 0.65)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface OrbitalParticleData {
  count: number;
  baseAngles: Float32Array;
  ringFlags: Uint8Array;
  radialOffsets: Float32Array;
  phaseOffsets: Float32Array;
  positions: Float32Array;
}

function createOrbitalParticleData(count: number): OrbitalParticleData {
  const baseAngles = new Float32Array(count);
  const ringFlags = new Uint8Array(count);
  const radialOffsets = new Float32Array(count);
  const phaseOffsets = new Float32Array(count);
  const positions = new Float32Array(count * 3);

  let seed = 9187;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    baseAngles[i] = nextRand() * Math.PI * 2;
    ringFlags[i] = i % 2;
    radialOffsets[i] = 0.25 + nextRand() * 0.65;
    phaseOffsets[i] = nextRand() * Math.PI * 2;
  }

  return {
    count,
    baseAngles,
    ringFlags,
    radialOffsets,
    phaseOffsets,
    positions,
  };
}

function wrapSignedAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let wrapped = ((rad + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  if (Math.abs(wrapped) < 1e-4) wrapped = 0;
  return wrapped;
}

export function IntertwinedRingsScene({
  mode,
  theme = "dark",
  activeEdition,
  sequenceCommand,
  ringGlowCommand = null,
  isCelebratingModalOpen,
  onEntranceHudReady,
  onEntranceComplete,
  onRevealReady,
  onSequenceComplete,
}: IntertwinedRingsSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const dimOverlayRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing" | "default">(
    "default"
  );

  const livePropsRef = useRef({
    mode,
    theme,
    activeEdition,
    sequenceCommand,
    ringGlowCommand,
    isCelebratingModalOpen,
    onEntranceHudReady,
    onEntranceComplete,
    onRevealReady,
    onSequenceComplete,
  });

  useEffect(() => {
    livePropsRef.current = {
      mode,
      theme,
      activeEdition,
      sequenceCommand,
      ringGlowCommand,
      isCelebratingModalOpen,
      onEntranceHudReady,
      onEntranceComplete,
      onRevealReady,
      onSequenceComplete,
    };
  }, [
    mode,
    theme,
    activeEdition,
    sequenceCommand,
    ringGlowCommand,
    isCelebratingModalOpen,
    onEntranceHudReady,
    onEntranceComplete,
    onRevealReady,
    onSequenceComplete,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Capability-driven WebGL2 initialization (never downgrades Apple devices by OS name)
    const compat = createCompatibleWebGLRenderer({
      antialias: true,
      alpha: true,
      preferHighPerformance: true,
    });
    if (!compat) {
      setWebglFailed(true);
      return;
    }
    const { renderer, capabilities } = compat;
    let activeQuality = compat.qualityProfile;
    const qualityMonitor = new AdaptiveQualityMonitor(activeQuality.tier);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = livePropsRef.current.activeEdition.lighting.exposure;

    // Capability-driven soft self-shadowing (modern Apple Metal GPUs receive full PCFSoftShadowMap)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = activeQuality.shadowMapType;

    const canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      `Interactive 3D intertwined sculpture — ${livePropsRef.current.activeEdition.name}`
    );
    canvas.className = "block w-full h-full touch-none select-none";
    canvas.style.touchAction = "none";
    canvas.style.webkitUserSelect = "none";
    (canvas.style as CSSStyleDeclaration & { webkitTouchCallout?: string }).webkitTouchCallout =
      "none";
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    let envPair = createStudioEnvironmentMapPair(renderer, capabilities);
    let envIntensityComp = envPair.isHdrPmrem ? 1.0 : 1.48;
    let directLightComp = envPair.isHdrPmrem ? 1.0 : activeQuality.directLightCompensation;
    let appliedTheme: "dark" | "light" = livePropsRef.current.theme;
    scene.environment =
      appliedTheme === "light" ? envPair.lightEnvTexture : envPair.darkEnvTexture;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    let baseCameraZ = 7.55;
    let smoothBaseCamZ = baseCameraZ;
    camera.position.set(0, 0, baseCameraZ);
    camera.lookAt(0, 0, 0);

    // Exact shared Option IV CAD geometries — identical 1:1 to Blueprint 3D Wireframe & Orthographic Specs
    // Outer Ring (ZED): Ø 240 mm, t = 8 mm chamfered bar | Inner Ring (NHIC): Ø 180 mm, t = 5 mm chamfered bar
    const outerRingGeometry = createSculptedRingGeometry(OUTER_RING_SPEC, {
      curveSegments: activeQuality.outerCurveSegments,
      profileSegments: activeQuality.outerProfileSegments,
      uRepeat: 6,
    });
    const innerRingGeometry = createSculptedRingGeometry(INNER_RING_SPEC, {
      curveSegments: activeQuality.innerCurveSegments,
      profileSegments: activeQuality.innerProfileSegments,
      uRepeat: 6,
    });
    const innerHaloGeometry = createSovereignHaloGeometry(
      activeQuality.haloCurveSegments,
      24
    );

    const brushedTexture = createBrushedTitaniumTexture();
    const sparkTexture = createSoftSparkTexture();

    const initialEd = livePropsRef.current.activeEdition;
    const matOptions = {
      enableIridescence: activeQuality.enableIridescence,
      enableClearcoat: activeQuality.enableClearcoat,
    };
    const handleA = createEvolvablePBRMaterial(
      initialEd.primaryMaterial,
      brushedTexture,
      matOptions
    );
    const handleB = createEvolvablePBRMaterial(
      initialEd.secondaryMaterial,
      brushedTexture,
      matOptions
    );
    const handleInner = createEvolvablePBRMaterial(
      initialEd.innerRingMaterial ?? initialEd.primaryMaterial,
      brushedTexture,
      matOptions
    );
    if (envIntensityComp !== 1.0) {
      handleA.material.envMapIntensity *= envIntensityComp;
      handleB.material.envMapIntensity *= envIntensityComp;
      handleInner.material.envMapIntensity *= envIntensityComp;
    }

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Ring A = Outer Ring (ZED, Ø 240 mm, t = 8 mm); Ring B = Inner Ring (NHIC, Ø 180 mm, t = 5 mm)
    const ringAMesh = new THREE.Mesh(outerRingGeometry, handleA.material);
    ringAMesh.castShadow = true;
    ringAMesh.receiveShadow = true;

    const ringBMesh = new THREE.Mesh(innerRingGeometry, handleB.material);
    ringBMesh.castShadow = true;
    ringBMesh.receiveShadow = true;

    const innerRingPivot = new THREE.Group();
    const innerRingMesh = new THREE.Mesh(innerHaloGeometry, handleInner.material);
    innerRingMesh.castShadow = true;
    innerRingMesh.receiveShadow = true;
    innerRingPivot.visible = initialEd.hasInnerSovereignRing;
    innerRingPivot.scale.setScalar(initialEd.hasInnerSovereignRing ? 1 : 0.001);
    innerRingPivot.add(innerRingMesh);

    sculptureGroup.add(ringAMesh);
    sculptureGroup.add(ringBMesh);
    sculptureGroup.add(innerRingPivot);

    // Orbital Metallic Embers / Crystalline Shards (strictly localized around ring curvature during evolution)
    const particleCount = activeQuality.particleCount;
    const particleData = createOrbitalParticleData(particleCount);
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(particleData.positions, 3)
    );
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(initialEd.evolutionEdgeColor),
      map: sparkTexture,
      size: 0.11,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    sculptureGroup.add(particlePoints);

    // Zero-Lag Single-Pass Background Environmental Ripple (hardware Early-Z locked at z = 0.9999 strictly behind the rings!)
    const backgroundRipple = createBackgroundRipple(initialEd);
    scene.add(backgroundRipple.mesh);

    // Dynamic Newly-Revealed Core Light radiating subtly ONLY during Phase 4 Energy Release
    const rippleCoreLight = new THREE.PointLight(
      new THREE.Color(initialEd.evolutionEdgeColor),
      0,
      14,
      1.6
    );
    rippleCoreLight.position.set(0, 0, 0.45);
    scene.add(rippleCoreLight);

    // Real-time physically-aligned dual-ring soft contact shadow projected from the actual 2 rings
    const contactShadowRig = createRingContactShadowRig(
      activeQuality.contactShadowResolution
    );
    scene.add(contactShadowRig.floorMesh);
    const shadowCaptureHidden: THREE.Object3D[] = [
      particlePoints,
      backgroundRipple.mesh,
    ];

    // Studio Lighting Rig with Capability-Calibrated Soft Self-Shadowing Key Light
    const fillLight = new THREE.AmbientLight(
      new THREE.Color(initialEd.lighting.fillColor),
      initialEd.lighting.fillIntensity
    );
    scene.add(fillLight);

    const keyLight = new THREE.DirectionalLight(
      new THREE.Color(initialEd.lighting.keyColor),
      initialEd.lighting.keyIntensity
    );
    keyLight.position.set(-3.8, 5.8, 6.4);
    keyLight.castShadow = true;
    const shadowRes = activeQuality.shadowMapSize;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1.2;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4.2;
    keyLight.shadow.bias = -0.0007;
    keyLight.shadow.radius = 3.5;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      new THREE.Color(initialEd.lighting.rimColor),
      initialEd.lighting.rimIntensity
    );
    rimLight.position.set(5.4, -2.2, 3.8);
    scene.add(rimLight);

    const pointerLight = new THREE.PointLight(
      new THREE.Color(initialEd.lighting.pointerLightColor),
      initialEd.lighting.pointerLightIntensity,
      18,
      1.5
    );
    pointerLight.position.set(0, 0.6, 4.6);
    scene.add(pointerLight);

    // Fixed-timestep Rigid-Body Hollow-Ring Physics Engine (synchronized with SCULPTURE_CAD_SPEC)
    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);

    // Analytical responsive sizing & pixel-budgeted Retina DPR (iPhone/iPad Portrait & Landscape + Desktop)
    const updateSize = () => {
      const width = container.clientWidth || window.innerWidth;
      const height =
        container.clientHeight ||
        window.visualViewport?.height ||
        window.innerHeight;
      const optimalDpr = computeOptimalPixelRatio(
        width,
        height,
        window.devicePixelRatio || 1,
        activeQuality
      );
      renderer.setPixelRatio(optimalDpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      backgroundRipple.setAspect(camera.aspect);
      baseCameraZ = computeResponsiveHeroCameraZ(camera.aspect, height, 45);
      camera.updateProjectionMatrix();
    };

    updateSize();
    // Pre-compile all shaders upfront so Phase 4 ignition has ZERO frame drop (guarded for iOS WebKit quirks)
    try {
      backgroundRipple.mesh.visible = true;
      renderer.compile(scene, camera);
      backgroundRipple.mesh.visible = false;
    } catch {
      backgroundRipple.mesh.visible = false;
    }

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);
    const onViewportResize = () => updateSize();
    window.visualViewport?.addEventListener("resize", onViewportResize);
    window.addEventListener("orientationchange", onViewportResize);

    // --- Coordinated Interaction State Machine ---
    let interactionState: SculptureInteractionState = "entrance";
    let activePointerId: number | null = null;
    let lastDragX = 0;
    let lastDragY = 0;
    let lastDragTimestamp = performance.now();
    const pointerNdc = { x: 0, y: 0 };

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = THREE.MathUtils.clamp(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -1,
        1
      );
      pointerNdc.y = THREE.MathUtils.clamp(
        -(((clientY - rect.top) / rect.height) * 2 - 1),
        -1,
        1
      );
    };

    const isCinematicLocked = () =>
      interactionState === "entrance" ||
      interactionState === "replay-rewind" ||
      interactionState === "evolution-prep" ||
      interactionState === "evolving";

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      cinematicAudio.unlock();
      if (isCinematicLocked() || livePropsRef.current.isCelebratingModalOpen) {
        return;
      }
      // Strict single-finger grab lock so a second touch on iPad/iPhone never causes rotation jumps
      if (activePointerId !== null && activePointerId !== e.pointerId) {
        return;
      }

      activePointerId = e.pointerId;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      lastDragTimestamp = performance.now();
      updatePointerNdc(e.clientX, e.clientY);

      physics.beginGrab();
      interactionState = "grabbed";
      setCursorMode("grabbing");

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore on synthetic events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || activePointerId === e.pointerId) {
        updatePointerNdc(e.clientX, e.clientY);
      }

      if (
        (interactionState !== "grabbed" && interactionState !== "dragging") ||
        (activePointerId !== null && e.pointerId !== activePointerId)
      ) {
        return;
      }

      const now = performance.now();
      const dtSec = Math.max(0.004, Math.min(0.05, (now - lastDragTimestamp) / 1000));
      lastDragTimestamp = now;

      // Clamp extreme single-frame touch delta spikes on rapid iOS swipe/lift transitions
      const dx = THREE.MathUtils.clamp(e.clientX - lastDragX, -88, 88);
      const dy = THREE.MathUtils.clamp(e.clientY - lastDragY, -88, 88);
      lastDragX = e.clientX;
      lastDragY = e.clientY;

      interactionState = "dragging";
      physics.applyDragDelta(dx, dy, dtSec);
    };

    // Prevent iOS Safari / Brave iOS swipe-back or rubber-band scroll ONLY while actively dragging the rings
    const onActiveTouchMove = (e: TouchEvent) => {
      if (activePointerId !== null && e.cancelable) {
        e.preventDefault();
      }
    };

    const finishDrag = (e?: PointerEvent) => {
      if (interactionState !== "grabbed" && interactionState !== "dragging") {
        return;
      }
      if (e && activePointerId !== null && e.pointerId !== activePointerId) {
        return;
      }

      const capturedId = activePointerId;
      activePointerId = null;
      physics.releaseGrab();
      interactionState = "released";
      setCursorMode("grab");

      if (capturedId !== null) {
        try {
          if (canvas.hasPointerCapture(capturedId)) {
            canvas.releasePointerCapture(capturedId);
          }
        } catch {
          // Ignore
        }
      }
    };

    const onPointerLeaveWindow = () => {
      if (interactionState !== "grabbed" && interactionState !== "dragging") {
        pointerNdc.x = 0;
        pointerNdc.y = 0;
      }
    };

    const onWindowBlur = () => {
      finishDrag();
      pointerNdc.x = 0;
      pointerNdc.y = 0;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("touchmove", onActiveTouchMove, { passive: false });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    document.addEventListener("mouseleave", onPointerLeaveWindow);
    window.addEventListener("blur", onWindowBlur);

    // Reduced Motion: calm damping factor without freezing the 3D loop
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersCalmerMotion = motionQuery.matches;
    const onMotionPrefChange = (e: MediaQueryListEvent) => {
      prefersCalmerMotion = e.matches;
    };
    motionQuery.addEventListener("change", onMotionPrefChange);

    // --- One-Time Luxury Website Entrance Controller (~3.0s, never replays on modal close) ---
    let isEntranceActive = true;
    let entranceElapsedSec = 0;
    let entranceHudFired = false;
    const openingFrame = evaluateEntranceFrame(0, prefersCalmerMotion);
    physics.snapToInitialPose(
      openingFrame.groupYaw,
      openingFrame.groupPitch,
      openingFrame.ringSpreadZ,
      openingFrame.ringTiltDelta
    );
    smoothBaseCamZ = baseCameraZ + openingFrame.cameraDollyZ;
    camera.position.set(0, 0, smoothBaseCamZ);
    cinematicAudio.playEntranceResonance(initialEd);

    // --- Single Authoritative Continuous Timeline Controller (Zero Dead Pauses, Zero Double-Starts) ---
    let appliedCommandId = -1;
    let appliedEditionId = initialEd.id;
    let activeCommandKind: SculptureSequenceCommand["kind"] | null = null;
    let activeOpenModalOnReveal = false;
    let isTimelineActive = false;
    let timelineElapsedSec = 0;
    let rewindDurationSec = 0;
    let forwardDurationSec: number = EVOLUTION_TIMING_CONSTANTS.STANDARD_FORWARD_SEC;
    let timelinePlaybackRate = 1.0;
    let forwardStyle: EvolutionStyleId = initialEd.evolutionStyle;
    let fromEdition: SculptureEdition = initialEd;
    let toEdition: SculptureEdition = initialEd;
    let revealReadyFired = false;

    // Residual smoothed cinematic offsets for zero-snap settling into ambient
    let smoothCinYaw = openingFrame.groupYaw;
    let smoothCinPitch = openingFrame.groupPitch;
    let smoothCinSpread = openingFrame.ringSpreadZ;
    let smoothCinTilt = openingFrame.ringTiltDelta;
    let smoothCamDolly = openingFrame.cameraDollyZ;

    const updateAtmosphereDom = (hex: string, alpha: number) => {
      if (!glowLayerRef.current) return;
      const isLight = livePropsRef.current.theme === "light";
      const scaledAlpha = isLight ? alpha * 0.42 : alpha;
      const alphaHex = Math.round(Math.min(1, Math.max(0, scaledAlpha)) * 255)
        .toString(16)
        .padStart(2, "0");
      glowLayerRef.current.style.background = isLight
        ? `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${alphaHex} 0%, rgba(243, 241, 236, 0.25) 54%, rgba(243, 241, 236, 0) 84%)`
        : `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${alphaHex} 0%, rgba(20, 24, 28, 0.36) 52%, rgba(8, 10, 12, 0) 84%)`;
    };

    updateAtmosphereDom(initialEd.atmosphere.centerGlowHex, 0);
    if (dimOverlayRef.current) {
      dimOverlayRef.current.style.opacity = openingFrame.darknessVeil.toFixed(3);
    }

    const restoreEntranceEnvIntensity = (ed: SculptureEdition) => {
      handleA.material.envMapIntensity =
        ed.primaryMaterial.envMapIntensity * envIntensityComp;
      handleB.material.envMapIntensity =
        ed.secondaryMaterial.envMapIntensity * envIntensityComp;
      handleInner.material.envMapIntensity =
        (ed.innerRingMaterial ?? ed.primaryMaterial).envMapIntensity *
        envIntensityComp;
      handleA.uniforms.uRevealSweep.value = -1;
      handleB.uniforms.uRevealSweep.value = -1;
      handleInner.uniforms.uRevealSweep.value = -1;
    };

    const applyInstantEdition = (ed: SculptureEdition) => {
      isTimelineActive = false;
      activeCommandKind = null;
      fromEdition = ed;
      toEdition = ed;
      appliedEditionId = ed.id;
      handleA.setInstantSpec(ed.primaryMaterial);
      handleB.setInstantSpec(ed.secondaryMaterial);
      handleInner.setInstantSpec(ed.innerRingMaterial ?? ed.primaryMaterial);
      innerRingPivot.visible = ed.hasInnerSovereignRing;
      innerRingPivot.scale.setScalar(ed.hasInnerSovereignRing ? 1 : 0.001);
      particleMat.opacity = 0;
      backgroundRipple.reset();
      rippleCoreLight.intensity = 0;
      if (!isEntranceActive && dimOverlayRef.current) {
        dimOverlayRef.current.style.opacity = "0";
      }
      if (!isEntranceActive) {
        updateAtmosphereDom(
          ed.atmosphere.centerGlowHex,
          ed.atmosphere.centerGlowAlpha
        );
      }
      canvas.setAttribute(
        "aria-label",
        `Interactive 3D intertwined sculpture — ${ed.name}`
      );
      // Wrap completed 2π revolution cleanly to 0 rad so the sculpture NEVER spins backwards!
      smoothCinYaw = wrapSignedAngle(smoothCinYaw);
      if (!isEntranceActive && isCinematicLocked()) {
        physics.resetInteractionVelocities();
        interactionState = "returning-to-ambient";
        setCursorMode("grab");
      }
    };

    const startCommand = (cmd: SculptureSequenceCommand) => {
      // If a dev/explicit command fires during initial opening, cleanly conclude entrance first
      if (isEntranceActive) {
        isEntranceActive = false;
        restoreEntranceEnvIntensity(cmd.fromEdition);
        if (!entranceHudFired) {
          entranceHudFired = true;
          livePropsRef.current.onEntranceHudReady?.();
        }
        livePropsRef.current.onEntranceComplete?.();
      }

      appliedCommandId = cmd.id;
      appliedEditionId = cmd.toEdition.id;
      activeCommandKind = cmd.kind;
      activeOpenModalOnReveal =
        cmd.openModalOnReveal ?? cmd.kind === "replay-full";
      fromEdition = cmd.fromEdition;
      toEdition = cmd.toEdition;
      forwardStyle = cmd.styleOverride ?? cmd.toEdition.evolutionStyle;
      timelinePlaybackRate = Math.max(0.25, Math.min(2.0, cmd.playbackRate ?? 1.0));
      revealReadyFired = false;

      // Cancel any active user drag or prior audio cleanly before starting
      finishDrag();
      physics.resetInteractionVelocities();

      if (cmd.kind === "snap") {
        cinematicAudio.stopActiveSequence(0.12);
        applyInstantEdition(cmd.toEdition);
        livePropsRef.current.onSequenceComplete?.(cmd.id, "snap");
        return;
      }

      isTimelineActive = true;
      timelineElapsedSec = 0;
      rewindDurationSec =
        cmd.kind === "replay-full"
          ? EVOLUTION_TIMING_CONSTANTS.REWIND_DURATION_SEC
          : 0;
      forwardDurationSec = cmd.toEdition.hasInnerSovereignRing
        ? EVOLUTION_TIMING_CONSTANTS.ANNIVERSARY_FORWARD_SEC
        : EVOLUTION_TIMING_CONSTANTS.STANDARD_FORWARD_SEC;

      interactionState = cmd.kind === "replay-full" ? "replay-rewind" : "evolving";
      setCursorMode("default");

      const styleMod = EVOLUTION_STYLE_MODULES[forwardStyle];
      const initialWave = cmd.kind === "replay-full" ? 1.0 : 0.0;

      handleA.setTransitionPair(
        fromEdition.primaryMaterial,
        toEdition.primaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        initialWave
      );
      handleB.setTransitionPair(
        fromEdition.secondaryMaterial,
        toEdition.secondaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        initialWave
      );
      handleInner.setTransitionPair(
        fromEdition.innerRingMaterial ?? fromEdition.primaryMaterial,
        toEdition.innerRingMaterial ?? toEdition.primaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        initialWave
      );

      // Keep particles strictly neutral silver until environmentColorBlend opens AFTER color reveal
      particleMat.color.set(0xd8dfe6);
      backgroundRipple.setEditionPalette(toEdition);
      rippleCoreLight.color.set(toEdition.evolutionEdgeColor);
      rippleCoreLight.intensity = 0;
      if (fromEdition.hasInnerSovereignRing || toEdition.hasInnerSovereignRing) {
        innerRingPivot.visible = true;
      }

      // Schedule sample-accurate layered cinematic soundscape with post-reveal ripple marker!
      cinematicAudio.playEvolutionSequence(toEdition, {
        rewindDurationSec: rewindDurationSec / timelinePlaybackRate,
        forwardDurationSec: forwardDurationSec / timelinePlaybackRate,
        impactNorm: EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM,
        rippleReleaseNorm: EVOLUTION_TIMING_CONSTANTS.RIPPLE_RELEASE_NORM,
        resolveNorm: EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM,
      });
    };

    // Working temporaries to keep 60fps loop zero-allocation
    const tmpKeyCol = new THREE.Color();
    const tmpRimCol = new THREE.Color();
    const tmpFillCol = new THREE.Color();
    const tmpPtrCol = new THREE.Color();
    const tmpGlowCol = new THREE.Color();
    const dstKeyCol = new THREE.Color();
    const dstRimCol = new THREE.Color();
    const dstFillCol = new THREE.Color();
    const dstPtrCol = new THREE.Color();
    const dstGlowCol = new THREE.Color();
    const neutralSilverCol = new THREE.Color(0xd8dfe6);
    const spineTmp = new THREE.Vector3();
    const transformedTmp = new THREE.Vector3();
    const originProjTmp = new THREE.Vector3();

    let ambientPhase = 0;
    let currentScale = openingFrame.sculptureScale;
    let lastTimestamp = performance.now();
    let rafId: number | null = null;

    // Personal Signature Ring Highlight Pulse State (ZED = Outer Ring A, NHIC = Inner Ring B)
    let appliedRingGlowId = -1;
    let zedGlowElapsed = -1;
    let nhicGlowElapsed = -1;
    const RING_GLOW_DURATION_SEC = 2.4;

    const evalRingGlowEnvelope = (elapsedSec: number): { intensity: number; sweepRad: number } => {
      if (elapsedSec < 0 || elapsedSec >= RING_GLOW_DURATION_SEC) {
        return { intensity: 0, sweepRad: 0 };
      }
      const u = elapsedSec / RING_GLOW_DURATION_SEC;
      // Silky 0.34s bloom -> warm poised hold -> graceful slow fade-out (never harsh or overdone)
      const attack = Math.min(1, u / 0.14);
      const smoothAttack = attack * attack * (3 - 2 * attack);
      const decay = u <= 0.34 ? 1 : Math.pow(1 - (u - 0.34) / 0.66, 2.15);
      const intensity = smoothAttack * decay;
      // One graceful 360° metallic sheen ribbon gliding smoothly around the ring loop
      const sweepEase = 1 - Math.pow(1 - u, 2.2);
      const sweepRad = -Math.PI * 0.4 + sweepEase * Math.PI * 2.15;
      return { intensity, sweepRad };
    };

    let frameCounter = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      frameCounter += 1;

      // Gradual, unobtrusive runtime FPS adaptation (only steps down if sustained FPS genuinely drops)
      const nextAdaptedTier = qualityMonitor.sample(rawDt);
      if (nextAdaptedTier) {
        activeQuality = buildProfileForTier(
          nextAdaptedTier,
          capabilities.supportsHalfFloatRT
        );
        updateSize();
      }

      const {
        mode: activeMode,
        theme: desiredTheme,
        activeEdition: desiredEdition,
        sequenceCommand: desiredCmd,
        ringGlowCommand: desiredRingGlow,
        isCelebratingModalOpen: modalOpen,
        onEntranceHudReady: entranceHudReadyCb,
        onEntranceComplete: entranceCompleteCb,
        onRevealReady: revealReadyCb,
        onSequenceComplete: completeCb,
      } = livePropsRef.current;

      // Sync 3D studio environment map & ambient atmosphere cleanly on Dark/Light switch
      if (desiredTheme !== appliedTheme) {
        appliedTheme = desiredTheme;
        scene.environment =
          desiredTheme === "light"
            ? envPair.lightEnvTexture
            : envPair.darkEnvTexture;
        if (!isEntranceActive && !isTimelineActive) {
          updateAtmosphereDom(
            desiredEdition.atmosphere.centerGlowHex,
            desiredEdition.atmosphere.centerGlowAlpha
          );
        }
      }

      // Trigger personal signature ring glow when ZED, NHIC, or & is clicked in the wordmark
      if (
        desiredRingGlow &&
        desiredRingGlow.id > appliedRingGlowId &&
        !isTimelineActive &&
        !isEntranceActive
      ) {
        appliedRingGlowId = desiredRingGlow.id;
        if (desiredRingGlow.target === "zed" || desiredRingGlow.target === "both") {
          zedGlowElapsed = 0;
        }
        if (desiredRingGlow.target === "nhic" || desiredRingGlow.target === "both") {
          nhicGlowElapsed = 0;
        }
      }

      // Dispatch new command if received (strict monotonic id check prevents StrictMode duplicate starts)
      if (desiredCmd && desiredCmd.id > appliedCommandId) {
        startCommand(desiredCmd);
      } else if (
        !isTimelineActive &&
        desiredEdition.id !== appliedEditionId
      ) {
        applyInstantEdition(desiredEdition);
      }

      // Advance One-Time Luxury Website Entrance (~3.0s, strictly independent of monthly evolution)
      let entranceFrame = isEntranceActive
        ? evaluateEntranceFrame(
            Math.min(
              1,
              entranceElapsedSec /
                (prefersCalmerMotion
                  ? ENTRANCE_TIMING.REDUCED_DURATION_SEC
                  : ENTRANCE_TIMING.DURATION_SEC)
            ),
            prefersCalmerMotion
          )
        : null;

      if (isEntranceActive) {
        interactionState = "entrance";
        entranceElapsedSec += dt;
        const entranceDur = prefersCalmerMotion
          ? ENTRANCE_TIMING.REDUCED_DURATION_SEC
          : ENTRANCE_TIMING.DURATION_SEC;
        const eNorm = Math.min(1, entranceElapsedSec / entranceDur);
        entranceFrame = evaluateEntranceFrame(eNorm, prefersCalmerMotion);

        if (!entranceHudFired && eNorm >= ENTRANCE_TIMING.HUD_REVEAL_NORM) {
          entranceHudFired = true;
          entranceHudReadyCb?.();
        }

        if (eNorm >= 1) {
          isEntranceActive = false;
          entranceFrame = null;
          restoreEntranceEnvIntensity(desiredEdition);
          smoothCinYaw = 0;
          smoothCinPitch = 0;
          smoothCinSpread = 0;
          smoothCinTilt = 0;
          smoothCamDolly = 0;
          physics.resetInteractionVelocities();
          interactionState = modalOpen ? "celebration" : "returning-to-ambient";
          setCursorMode(modalOpen ? "default" : "grab");
          if (dimOverlayRef.current) dimOverlayRef.current.style.opacity = "0";
          updateAtmosphereDom(
            desiredEdition.atmosphere.centerGlowHex,
            desiredEdition.atmosphere.centerGlowAlpha
          );
          entranceCompleteCb?.();
        }
      }

      // Advance SINGLE authoritative continuous evolution timeline (zero dead stops or repeated segments)
      let evoFrame: EvolutionFrameKinematics = IDLE_EVOLUTION_FRAME;
      let envColorBlend = 1.0;

      if (isTimelineActive) {
        timelineElapsedSec += dt * timelinePlaybackRate;
        const totalDurationSec = rewindDurationSec + forwardDurationSec;

        if (rewindDurationSec > 0 && timelineElapsedSec < rewindDurationSec) {
          interactionState = "replay-rewind";
          const rwNorm = Math.min(1, timelineElapsedSec / rewindDurationSec);
          evoFrame = evaluateRewindFrame(rwNorm);
          envColorBlend = evoFrame.environmentColorBlend;
        } else {
          interactionState = "evolving";
          const forwardElapsed = Math.max(0, timelineElapsedSec - rewindDurationSec);
          const tNorm = Math.min(1, forwardElapsed / forwardDurationSec);
          const styleMod = EVOLUTION_STYLE_MODULES[forwardStyle];
          evoFrame = styleMod.evaluateFrame(tNorm);
          // Strict anti-spoiler environment gate (0.0 until rings reveal their new color!)
          envColorBlend = evoFrame.environmentColorBlend;

          // Synchronized Celebration Reveal handoff right after unobstructed Phase 5 Settlement
          if (!revealReadyFired && tNorm >= EVOLUTION_TIMING_CONSTANTS.REVEAL_READY_NORM) {
            revealReadyFired = true;
            revealReadyCb?.(
              appliedCommandId,
              activeCommandKind ?? "evolve",
              activeOpenModalOnReveal
            );
          }

          if (timelineElapsedSec >= totalDurationSec) {
            const finishedId = appliedCommandId;
            const finishedKind = activeCommandKind ?? "evolve";
            smoothCinYaw = evoFrame.extraGroupYaw;
            applyInstantEdition(toEdition);
            completeCb?.(finishedId, finishedKind);
          }
        }
      }

      // Transition Released / Returning-to-Ambient smoothly back to Ambient once settled
      if (
        (interactionState === "released" ||
          interactionState === "returning-to-ambient") &&
        physics.isSettledInAmbient()
      ) {
        interactionState = modalOpen ? "celebration" : "ambient";
      } else if (interactionState === "ambient" && modalOpen) {
        interactionState = "celebration";
      } else if (interactionState === "celebration" && !modalOpen) {
        interactionState = "ambient";
      }

      // Sync Shader Uniforms & Continuously Interpolate ALL Physical Scalar Properties (Zero Frame-0 Snap!)
      const isSequencePlaying = isTimelineActive;
      if (isSequencePlaying) {
        for (const h of [handleA, handleB, handleInner]) {
          h.uniforms.uWaveProgress.value = evoFrame.shaderWaveProgress;
          h.uniforms.uAwakening.value = evoFrame.awakeningEnergy;
          h.uniforms.uAccumulation.value = evoFrame.accumulationEnergy;
          h.uniforms.uMorphIntensity.value = evoFrame.morphIntensity;
          h.uniforms.uImpactPulse.value = evoFrame.impactPulse;
          h.uniforms.uRevealSweep.value = evoFrame.revealSweep;
          h.syncScalarBlend(evoFrame.shaderWaveProgress);
        }

        // Sovereign 3rd inner ring emergence / retraction
        if (toEdition.hasInnerSovereignRing && !fromEdition.hasInnerSovereignRing) {
          innerRingPivot.visible = true;
          innerRingPivot.scale.setScalar(
            Math.max(0.001, evoFrame.innerRingReveal)
          );
        } else if (
          !toEdition.hasInnerSovereignRing &&
          fromEdition.hasInnerSovereignRing
        ) {
          const rScale = 1 - evoFrame.innerRingReveal;
          innerRingPivot.scale.setScalar(Math.max(0.001, rScale));
          if (rScale <= 0.01) innerRingPivot.visible = false;
        }
      } else if (entranceFrame) {
        // Phase 1-3 Entrance: gradual studio reflection emergence & grazing sweep on current material
        handleA.material.envMapIntensity =
          desiredEdition.primaryMaterial.envMapIntensity * entranceFrame.envMapFactor;
        handleB.material.envMapIntensity =
          desiredEdition.secondaryMaterial.envMapIntensity * entranceFrame.envMapFactor;
        handleInner.material.envMapIntensity =
          (desiredEdition.innerRingMaterial ?? desiredEdition.primaryMaterial)
            .envMapIntensity * entranceFrame.envMapFactor;
        handleA.uniforms.uRevealSweep.value = entranceFrame.revealSweep;
        handleB.uniforms.uRevealSweep.value = entranceFrame.revealSweep;
        handleInner.uniforms.uRevealSweep.value = entranceFrame.revealSweep;
      }

      // Advance ambient kinetic time cleanly (paused during user hold, entrance & evolution)
      const motionScale = prefersCalmerMotion ? 0.45 : 1.0;
      const editionForMotion = isSequencePlaying ? toEdition : desiredEdition;
      const kin = editionForMotion.kinematics;

      if (
        interactionState === "ambient" ||
        interactionState === "celebration" ||
        interactionState === "returning-to-ambient"
      ) {
        const celebBoost = modalOpen
          ? 1.28
          : activeMode === "celebration"
            ? 1.12
            : 1.0;
        ambientPhase += dt * celebBoost * motionScale;
      }

      const shaderTime = now * 0.001;
      handleA.uniforms.uTime.value = shaderTime;
      handleB.uniforms.uTime.value = shaderTime;
      handleInner.uniforms.uTime.value = shaderTime;

      // Update Signature Personal Ring Glow (ZED = Outer Ring A, NHIC = Inner Ring B)
      if (isSequencePlaying || isEntranceActive) {
        zedGlowElapsed = -1;
        nhicGlowElapsed = -1;
        handleA.uniforms.uHighlightGlow.value = 0;
        handleB.uniforms.uHighlightGlow.value = 0;
      } else {
        if (zedGlowElapsed >= 0) {
          zedGlowElapsed += dt;
          if (zedGlowElapsed >= RING_GLOW_DURATION_SEC) zedGlowElapsed = -1;
        }
        if (nhicGlowElapsed >= 0) {
          nhicGlowElapsed += dt;
          if (nhicGlowElapsed >= RING_GLOW_DURATION_SEC) nhicGlowElapsed = -1;
        }
        const zedGlow = evalRingGlowEnvelope(zedGlowElapsed);
        const nhicGlow = evalRingGlowEnvelope(nhicGlowElapsed);
        handleA.uniforms.uHighlightGlow.value = zedGlow.intensity;
        handleA.uniforms.uHighlightSweep.value = zedGlow.sweepRad;
        handleB.uniforms.uHighlightGlow.value = nhicGlow.intensity;
        handleB.uniforms.uHighlightSweep.value = nhicGlow.sweepRad;
      }

      // Feed authoritative choreography offsets cleanly (Entrance OR Evolution, never competing!)
      if (isSequencePlaying) {
        smoothCinYaw = evoFrame.extraGroupYaw;
        smoothCinPitch = evoFrame.extraGroupPitch;
        smoothCinSpread = evoFrame.ringSeparationZ;
        smoothCinTilt = evoFrame.ringTiltDelta;
        smoothCamDolly = evoFrame.cameraDollyOffsetZ;
      } else if (entranceFrame) {
        smoothCinYaw = entranceFrame.groupYaw;
        smoothCinPitch = entranceFrame.groupPitch;
        smoothCinSpread = entranceFrame.ringSpreadZ;
        smoothCinTilt = entranceFrame.ringTiltDelta;
        smoothCamDolly = entranceFrame.cameraDollyZ;
      } else {
        const decayAlpha = 1 - Math.exp(-3.4 * dt);
        smoothCinYaw *= 1 - decayAlpha;
        smoothCinPitch *= 1 - decayAlpha;
        smoothCinSpread *= 1 - decayAlpha;
        smoothCinTilt *= 1 - decayAlpha;
        smoothCamDolly *= 1 - decayAlpha;
      }

      // Step 120Hz Collision-Safe Hollow-Ring Rigid-Body Physics
      const physOut = physics.step({
        dt,
        state: interactionState,
        ambientPhase,
        orbitSpeed: kin.orbitSpeed,
        yawAmplitude: kin.yawAmplitude,
        pitchAmplitude: kin.pitchAmplitude,
        independentPulseSpeed: kin.independentPulseSpeed,
        floatAmplitude: kin.floatAmplitude,
        motionScale,
        pointerX: pointerNdc.x,
        pointerY: pointerNdc.y,
        cinematicGroupYaw: smoothCinYaw,
        cinematicGroupPitch: smoothCinPitch,
        cinematicRingSpreadZ: smoothCinSpread,
        cinematicRingTiltDelta: smoothCinTilt,
      });

      sculptureGroup.quaternion.copy(physOut.groupQuaternion);
      sculptureGroup.position.copy(physOut.groupPosition);

      ringAMesh.quaternion.copy(physOut.ringA.quaternion);
      ringAMesh.position.copy(physOut.ringA.position);
      ringBMesh.quaternion.copy(physOut.ringB.quaternion);
      ringBMesh.position.copy(physOut.ringB.position);

      if (innerRingPivot.visible) {
        innerRingPivot.rotation.y = shaderTime * 0.45 * motionScale;
        innerRingPivot.rotation.x =
          THREE.MathUtils.degToRad(56) + Math.sin(shaderTime * 0.65) * 0.14;
      }

      // Sculpture Scale (Entrance depth arrival OR Evolution breathing OR Modal subtle poise)
      const desiredScale = entranceFrame
        ? entranceFrame.sculptureScale
        : (modalOpen ? 1.035 : 1.0) *
          (isSequencePlaying ? evoFrame.sculptureScaleMultiplier : 1);
      currentScale += (desiredScale - currentScale) * (1 - Math.exp(-7.5 * dt));
      sculptureGroup.scale.setScalar(currentScale);

      // Update Orbital Metallic Embers / Crystalline Shards strictly when active
      if (isSequencePlaying && evoFrame.particleActivity > 0.01) {
        const posAttr = particleGeo.getAttribute(
          "position"
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const spread = 0.14 + evoFrame.morphIntensity * 0.44 + evoFrame.impactPulse * 0.22;
        const swirlSpeed = evoFrame.phase === "rewind" ? -1.4 : 1.85;

        for (let i = 0; i < particleData.count; i++) {
          const isOuterRing = particleData.ringFlags[i] === 0;
          const ringSpec = isOuterRing ? OUTER_RING_SPEC : INNER_RING_SPEC;
          const tAngle =
            particleData.baseAngles[i] +
            shaderTime * swirlSpeed * 0.35 +
            particleData.phaseOffsets[i] * 0.25;
          evalRingSpinePoint(
            tAngle,
            ringSpec.majorRadius,
            ringSpec.minorRadius,
            ringSpec.ovalFullness,
            spineTmp
          );

          const lift =
            particleData.radialOffsets[i] *
            spread *
            (0.55 + 0.45 * Math.sin(shaderTime * 3.1 + particleData.phaseOffsets[i]));
          spineTmp.x *= 1 + lift * 0.22;
          spineTmp.y *= 1 + lift * 0.22;
          spineTmp.z =
            Math.cos(shaderTime * 2.4 + particleData.phaseOffsets[i]) * lift;

          const targetRingPose = isOuterRing ? physOut.ringA : physOut.ringB;
          transformedTmp
            .copy(spineTmp)
            .applyQuaternion(targetRingPose.quaternion)
            .add(targetRingPose.position);

          const idx3 = i * 3;
          arr[idx3] = transformedTmp.x;
          arr[idx3 + 1] = transformedTmp.y;
          arr[idx3 + 2] = transformedTmp.z;
        }
        posAttr.needsUpdate = true;
        particleMat.opacity = Math.min(0.85, evoFrame.particleActivity * 0.82);
      } else if (particleMat.opacity > 0.001) {
        particleMat.opacity = 0;
      }

      // Phase 4 Post-Reveal Core Ring Illumination (strictly 0 until AFTER rings reveal new color!)
      if (isSequencePlaying && evoFrame.rippleLightIntensity > 0.002) {
        rippleCoreLight.intensity = evoFrame.rippleLightIntensity * 4.4;
      } else {
        rippleCoreLight.intensity *= Math.exp(-10 * dt);
      }

      // Controlled Cinematic Noise-Based Camera Shake + Directional Impact Recoil Impulse (strictly camera layer)
      const recoilZ = isSequencePlaying && !prefersCalmerMotion
        ? evoFrame.cameraImpactImpulse * 0.34
        : 0;
      const ambientCamSway = entranceFrame
        ? 0
        : Math.sin(ambientPhase * 0.55) * 0.1 * motionScale;
      const targetBaseCamZ = baseCameraZ + smoothCamDolly + ambientCamSway;
      const camLerpRate = entranceFrame ? 8.5 : 5.4;
      smoothBaseCamZ += (targetBaseCamZ - smoothBaseCamZ) * (1 - Math.exp(-camLerpRate * dt));
      camera.position.z = smoothBaseCamZ + recoilZ;

      if (
        isSequencePlaying &&
        (evoFrame.cameraShakeIntensity > 0.003 || evoFrame.cameraImpactImpulse > 0.003) &&
        !prefersCalmerMotion
      ) {
        // Smooth organic multi-octave harmonic noise + crisp directional recoil impulse at impact
        const amp = evoFrame.cameraShakeIntensity * 0.105;
        const nx =
          Math.sin(shaderTime * 27.0) * 0.52 +
          Math.sin(shaderTime * 43.3 + 1.2) * 0.31 +
          Math.cos(shaderTime * 67.1 + 2.4) * 0.17;
        const ny =
          Math.cos(shaderTime * 29.7 + 0.7) * 0.52 +
          Math.sin(shaderTime * 51.9 + 2.1) * 0.31 +
          Math.cos(shaderTime * 63.3 + 0.4) * 0.17;
        const impulseRecoil = evoFrame.cameraImpactImpulse * 0.085;
        camera.position.x = nx * amp - impulseRecoil * 0.65;
        camera.position.y = ny * amp + impulseRecoil * 0.5;
      } else {
        const settleAlpha = 1 - Math.exp(-7.5 * dt);
        camera.position.x *= 1 - settleAlpha;
        camera.position.y *= 1 - settleAlpha;
      }
      camera.lookAt(0, 0, 0);

      // Cursor-Responsive Specular Highlight Light
      const lightPtrLerp = 1 - Math.exp(-4.8 * dt);
      const targetPtrX = pointerNdc.x * 4.2;
      const targetPtrY = pointerNdc.y * 2.8 + 0.5;
      pointerLight.position.x += (targetPtrX - pointerLight.position.x) * lightPtrLerp;
      pointerLight.position.y += (targetPtrY - pointerLight.position.y) * lightPtrLerp;
      keyLight.position.x = -3.8 + pointerLight.position.x * 0.24;
      keyLight.position.y = 5.8 + pointerLight.position.y * 0.2;

      // Smooth Studio Lighting, Atmosphere & Anti-Spoiler Color Gating
      const fromL = fromEdition.lighting;
      const toL = editionForMotion.lighting;
      const boost = isSequencePlaying ? evoFrame.lightBoost : 1.0;

      const eKey = entranceFrame ? entranceFrame.keyLightFactor : 1.0;
      const eRim = entranceFrame ? entranceFrame.rimLightFactor : 1.0;
      const eFill = entranceFrame ? entranceFrame.fillLightFactor : 1.0;
      const ePtr = entranceFrame ? entranceFrame.pointerLightFactor : 1.0;
      const eShadow = entranceFrame ? entranceFrame.shadowFactor : 1.0;

      tmpKeyCol.set(fromL.keyColor);
      dstKeyCol.set(toL.keyColor);
      keyLight.color.copy(tmpKeyCol).lerp(dstKeyCol, envColorBlend);
      keyLight.intensity =
        THREE.MathUtils.lerp(fromL.keyIntensity, toL.keyIntensity, envColorBlend) *
        boost *
        eKey *
        directLightComp;

      tmpRimCol.set(fromL.rimColor);
      dstRimCol.set(toL.rimColor);
      rimLight.color.copy(tmpRimCol).lerp(dstRimCol, envColorBlend);
      rimLight.intensity =
        THREE.MathUtils.lerp(fromL.rimIntensity, toL.rimIntensity, envColorBlend) *
        boost *
        eRim *
        directLightComp;

      tmpFillCol.set(fromL.fillColor);
      dstFillCol.set(toL.fillColor);
      fillLight.color.copy(tmpFillCol).lerp(dstFillCol, envColorBlend);
      fillLight.intensity =
        THREE.MathUtils.lerp(fromL.fillIntensity, toL.fillIntensity, envColorBlend) *
        eFill *
        directLightComp;

      tmpPtrCol.set(fromL.pointerLightColor);
      dstPtrCol.set(toL.pointerLightColor);
      pointerLight.color.copy(tmpPtrCol).lerp(dstPtrCol, envColorBlend);
      pointerLight.intensity =
        THREE.MathUtils.lerp(
          fromL.pointerLightIntensity,
          toL.pointerLightIntensity,
          envColorBlend
        ) *
        boost *
        ePtr *
        directLightComp;

      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        fromL.exposure,
        toL.exposure,
        envColorBlend
      );

      if (envIntensityComp !== 1.0 && !entranceFrame) {
        const targetA =
          THREE.MathUtils.lerp(
            fromEdition.primaryMaterial.envMapIntensity,
            editionForMotion.primaryMaterial.envMapIntensity,
            isSequencePlaying ? envColorBlend : 1
          ) * envIntensityComp;
        if (Math.abs(handleA.material.envMapIntensity - targetA) > 0.002) {
          handleA.material.envMapIntensity = targetA;
          handleB.material.envMapIntensity =
            THREE.MathUtils.lerp(
              fromEdition.secondaryMaterial.envMapIntensity,
              editionForMotion.secondaryMaterial.envMapIntensity,
              isSequencePlaying ? envColorBlend : 1
            ) * envIntensityComp;
          handleInner.material.envMapIntensity =
            THREE.MathUtils.lerp(
              (fromEdition.innerRingMaterial ?? fromEdition.primaryMaterial)
                .envMapIntensity,
              (
                editionForMotion.innerRingMaterial ??
                editionForMotion.primaryMaterial
              ).envMapIntensity,
              isSequencePlaying ? envColorBlend : 1
            ) * envIntensityComp;
        }
      }

      const baseShadowOpacity =
        THREE.MathUtils.lerp(
          fromEdition.atmosphere.shadowOpacity,
          editionForMotion.atmosphere.shadowOpacity,
          envColorBlend
        ) * eShadow;

      const shouldUpdateShadow =
        activeQuality.contactShadowEveryNFrames <= 1 ||
        frameCounter % activeQuality.contactShadowEveryNFrames === 0 ||
        interactionState === "dragging" ||
        isSequencePlaying ||
        Boolean(entranceFrame);

      if (shouldUpdateShadow) {
        tmpGlowCol
          .set(fromEdition.primaryMaterial.color)
          .lerp(dstGlowCol.set(editionForMotion.primaryMaterial.color), envColorBlend);
        contactShadowRig.update({
          renderer,
          scene,
          sculptureGroup,
          ringAMesh,
          ringBMesh,
          hiddenDuringCapture: shadowCaptureHidden,
          theme: desiredTheme,
          editionTintHex: `#${tmpGlowCol.getHexString()}`,
          baseOpacity: baseShadowOpacity,
          pointerShiftX: pointerLight.position.x,
          pointerShiftY: pointerLight.position.y,
        });
      }

      if (dimOverlayRef.current) {
        if (entranceFrame) {
          dimOverlayRef.current.style.opacity = entranceFrame.darknessVeil.toFixed(3);
        } else {
          dimOverlayRef.current.style.opacity = isSequencePlaying
            ? evoFrame.environmentDim.toFixed(3)
            : "0";
        }
      }

      if (entranceFrame) {
        updateAtmosphereDom(
          desiredEdition.atmosphere.centerGlowHex,
          desiredEdition.atmosphere.centerGlowAlpha * entranceFrame.atmosphereFactor
        );
      } else if (isSequencePlaying) {
        // Strict anti-spoiler gate: particles stay neutral silver & aura stays in fromEdition
        // until envColorBlend opens AFTER the sculpture itself unveils the new material!
        tmpGlowCol
          .copy(neutralSilverCol)
          .lerp(dstGlowCol.set(editionForMotion.evolutionEdgeColor), envColorBlend);
        particleMat.color.copy(tmpGlowCol);

        tmpGlowCol
          .set(fromEdition.atmosphere.centerGlowHex)
          .lerp(dstGlowCol.set(editionForMotion.atmosphere.centerGlowHex), envColorBlend);
        updateAtmosphereDom(
          `#${tmpGlowCol.getHexString()}`,
          THREE.MathUtils.lerp(
            fromEdition.atmosphere.centerGlowAlpha,
            editionForMotion.atmosphere.centerGlowAlpha,
            envColorBlend
          ) +
            evoFrame.rippleLightIntensity * 0.16
        );
      }

      // Update background environmental ripple strictly behind the 3D rings (single-pass, zero FBO lag!)
      if (isSequencePlaying && evoFrame.shockwaveProgress >= 0 && evoFrame.shockwaveStrength > 0.002) {
        originProjTmp.copy(sculptureGroup.position).project(camera);
        backgroundRipple.update(
          evoFrame.shockwaveProgress,
          evoFrame.shockwaveStrength,
          shaderTime,
          originProjTmp.x,
          originProjTmp.y
        );
      } else {
        backgroundRipple.reset();
      }

      renderer.render(scene, camera);
    };

    // Graceful iOS/iPadOS WebGL context-loss recovery (common when switching tabs on iPad)
    let isContextLost = false;
    const onWebGLContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      finishDrag();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    const onWebGLContextRestored = () => {
      isContextLost = false;
      // Rebuild PMREM studio reflection cubemaps after iOS/iPadOS tab-switch context loss
      // so metallic rings NEVER turn dark/dull upon returning to the tab!
      envPair.dispose();
      envPair = createStudioEnvironmentMapPair(renderer, capabilities);
      envIntensityComp = envPair.isHdrPmrem ? 1.0 : 1.48;
      directLightComp = envPair.isHdrPmrem
        ? 1.0
        : activeQuality.directLightCompensation;
      scene.environment =
        appliedTheme === "light"
          ? envPair.lightEnvTexture
          : envPair.darkEnvTexture;
      updateSize();
      if (rafId === null && document.visibilityState !== "hidden") {
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    canvas.addEventListener("webglcontextlost", onWebGLContextLost, false);
    canvas.addEventListener("webglcontextrestored", onWebGLContextRestored, false);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        finishDrag();
        if (isTimelineActive) {
          cinematicAudio.stopActiveSequence(0.15);
        }
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null && !isContextLost) {
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
      cinematicAudio.stopActiveSequence(0.08);
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      window.removeEventListener("orientationchange", onViewportResize);
      canvas.removeEventListener("webglcontextlost", onWebGLContextLost);
      canvas.removeEventListener("webglcontextrestored", onWebGLContextRestored);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("touchmove", onActiveTouchMove);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      document.removeEventListener("mouseleave", onPointerLeaveWindow);
      window.removeEventListener("blur", onWindowBlur);
      motionQuery.removeEventListener("change", onMotionPrefChange);
      document.removeEventListener("visibilitychange", handleVisibility);

      outerRingGeometry.dispose();
      innerRingGeometry.dispose();
      innerHaloGeometry.dispose();
      particleGeo.dispose();
      backgroundRipple.dispose();
      contactShadowRig.dispose();
      handleA.material.dispose();
      handleB.material.dispose();
      handleInner.material.dispose();
      particleMat.dispose();
      brushedTexture.dispose();
      sparkTexture.dispose();
      envPair.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
    // Scene lifecycle initializes once and streams reactive updates cleanly through livePropsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglFailed) {
    return (
      <SculptureWebGL1Fallback
        mode={mode}
        theme={theme}
        activeEdition={activeEdition}
        sequenceCommand={sequenceCommand}
        ringGlowCommand={ringGlowCommand}
        isCelebratingModalOpen={isCelebratingModalOpen}
        onEntranceHudReady={onEntranceHudReady}
        onEntranceComplete={onEntranceComplete}
        onRevealReady={onRevealReady}
        onSequenceComplete={onSequenceComplete}
      />
    );
  }

  const cursorClass =
    cursorMode === "grabbing"
      ? "cursor-grabbing"
      : cursorMode === "grab"
        ? "cursor-grab"
        : "cursor-default";

  return (
    <div className={`absolute inset-0 w-full h-full overflow-hidden ${cursorClass}`}>
      {/* Dynamic Edition Studio Atmosphere Glow */}
      <div
        ref={glowLayerRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
        aria-hidden="true"
      />
      {/* Phase 1-3 Cinematic Environment Anticipation Dimming Layer */}
      <div
        ref={dimOverlayRef}
        className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ${
          theme === "light" ? "bg-[#DDD8CE]" : "bg-[#040507]"
        }`}
        aria-hidden="true"
      />
      <div ref={containerRef} className="relative w-full h-full" />
    </div>
  );
}
