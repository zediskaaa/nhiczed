"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  EVOLUTION_STYLE_MODULES,
  IDLE_EVOLUTION_FRAME,
  evaluateRewindFrame,
  type EvolutionFrameKinematics,
} from "@/editions/evolution-choreography";
import { createEvolvablePBRMaterial } from "@/editions/pbr-evolution-shader";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { playTransformationImpactChime } from "@/lib/cinematic-audio";
import {
  DEFAULT_RING_SPEC,
  InterlockedSculpturePhysics,
  evalSquircleSpinePoint,
  type SculptureInteractionState,
} from "@/lib/sculpture-physics";
import type { CountdownMode } from "@/lib/timepiece-engine";

export interface SculptureSequenceCommand {
  id: number;
  kind: "evolve" | "replay-full" | "snap";
  fromEdition: SculptureEdition;
  toEdition: SculptureEdition;
  styleOverride?: EvolutionStyleId | null;
}

export interface IntertwinedRingsSceneProps {
  mode: CountdownMode;
  activeEdition: SculptureEdition;
  sequenceCommand: SculptureSequenceCommand | null;
  isCelebratingModalOpen: boolean;
  /** Fires smoothly as final settlement begins (~90% progress) so Celebration UI enters seamlessly. */
  onRevealReady?: (
    commandId: number,
    kind: SculptureSequenceCommand["kind"]
  ) => void;
  onSequenceComplete?: (
    commandId: number,
    kind: SculptureSequenceCommand["kind"]
  ) => void;
}

/**
 * Generates a C∞-smooth sculptural rounded-squircle ribbon BufferGeometry matching
 * DEFAULT_RING_SPEC dimensions so visual mesh and solid capsule colliders stay synchronized.
 */
function createTitaniumRibbonGeometry(
  majorRadius = DEFAULT_RING_SPEC.majorRadius,
  minorRadius = DEFAULT_RING_SPEC.minorRadius,
  halfWidth = 0.235,
  halfDepth = 0.125,
  cantAngleRad = 0.36,
  curveSegments = 240,
  profileSegments = 36
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();

  const cols = curveSegments + 1;
  const rows = profileSegments + 1;
  const vertexCount = cols * rows;

  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  const cosCant = Math.cos(cantAngleRad);
  const sinCant = Math.sin(cantAngleRad);

  const pPrev = new THREE.Vector3();
  const pCurr = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const normal2D = new THREE.Vector3();
  const binormal = new THREE.Vector3(0, 0, 1);
  const axisW = new THREE.Vector3();
  const axisD = new THREE.Vector3();

  const eps = 1e-4;

  for (let i = 0; i <= curveSegments; i++) {
    const uRatio = i / curveSegments;
    const t = uRatio * Math.PI * 2;

    evalSquircleSpinePoint(t, majorRadius, minorRadius, pCurr);
    evalSquircleSpinePoint(t - eps, majorRadius, minorRadius, pPrev);
    evalSquircleSpinePoint(t + eps, majorRadius, minorRadius, pNext);

    tangent.subVectors(pNext, pPrev).normalize();
    normal2D.set(tangent.y, -tangent.x, 0).normalize();

    axisW
      .copy(normal2D)
      .multiplyScalar(cosCant)
      .addScaledVector(binormal, sinCant);
    axisD
      .copy(normal2D)
      .multiplyScalar(-sinCant)
      .addScaledVector(binormal, cosCant);

    for (let j = 0; j <= profileSegments; j++) {
      const vRatio = j / profileSegments;
      const phi = vRatio * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);

      const localW = halfWidth * cp * (1 + 0.15 * sp * sp);
      const localD = halfDepth * sp * (1 + 0.15 * cp * cp);

      const idx = i * rows + j;
      const pIdx = idx * 3;
      const uvIdx = idx * 2;

      positions[pIdx] = pCurr.x + axisW.x * localW + axisD.x * localD;
      positions[pIdx + 1] = pCurr.y + axisW.y * localW + axisD.y * localD;
      positions[pIdx + 2] = pCurr.z + axisW.z * localW + axisD.z * localD;

      uvs[uvIdx] = uRatio * 6;
      uvs[uvIdx + 1] = vRatio;
    }
  }

  for (let i = 0; i < curveSegments; i++) {
    for (let j = 0; j < profileSegments; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = (i + 1) * rows + (j + 1);
      const d = i * rows + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();

  // Weld periodic seam normals so reflections wrap seamlessly around the full loop
  const normalAttr = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();

  for (let j = 0; j <= profileSegments; j++) {
    const idxStart = j;
    const idxEnd = curveSegments * rows + j;
    nA.fromBufferAttribute(normalAttr, idxStart);
    nB.fromBufferAttribute(normalAttr, idxEnd);
    nA.add(nB).normalize();
    normalAttr.setXYZ(idxStart, nA.x, nA.y, nA.z);
    normalAttr.setXYZ(idxEnd, nA.x, nA.y, nA.z);
  }

  for (let i = 0; i <= curveSegments; i++) {
    const idxStart = i * rows;
    const idxEnd = i * rows + profileSegments;
    nA.fromBufferAttribute(normalAttr, idxStart);
    nB.fromBufferAttribute(normalAttr, idxEnd);
    nA.add(nB).normalize();
    normalAttr.setXYZ(idxStart, nA.x, nA.y, nA.z);
    normalAttr.setXYZ(idxEnd, nA.x, nA.y, nA.z);
  }

  normalAttr.needsUpdate = true;
  return geometry;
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.3)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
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
  texture.needsUpdate = true;
  return texture;
}

function createStudioEnvironmentMap(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x080a0c);

  const disposables: Array<{ dispose: () => void }> = [];

  const addLightPanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Multi-panel studio softbox reflections for realistic metallic gradients
  addLightPanel(15, 5.5, 0xf0f2f4, 2.55, [-3.8, 8.8, 6.2], [0, 0, 0]);
  addLightPanel(5.5, 13.5, 0xc6cdd2, 2.0, [9.2, 1.8, 4.6], [0, 0, 0]);
  addLightPanel(6.5, 11.5, 0x8b969c, 1.25, [-9.6, -1.6, 3.6], [0, 0, 0]);
  addLightPanel(16, 8, 0x30383d, 0.72, [0, -8.8, 2.2], [0, 0, 0]);
  addLightPanel(12, 4.5, 0xdce4ea, 1.62, [0, 5.8, -8.2], [0, 0, 0]);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  disposables.forEach((d) => d.dispose());
  pmrem.dispose();

  return renderTarget.texture;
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

const REWIND_DURATION_MS = 2300;
const ANTICIPATION_HOLD_MS = 780;

export function IntertwinedRingsScene({
  mode,
  activeEdition,
  sequenceCommand,
  isCelebratingModalOpen,
  onRevealReady,
  onSequenceComplete,
}: IntertwinedRingsSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const dimOverlayRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing" | "default">(
    "grab"
  );

  const livePropsRef = useRef({
    mode,
    activeEdition,
    sequenceCommand,
    isCelebratingModalOpen,
    onRevealReady,
    onSequenceComplete,
  });

  useEffect(() => {
    livePropsRef.current = {
      mode,
      activeEdition,
      sequenceCommand,
      isCelebratingModalOpen,
      onRevealReady,
      onSequenceComplete,
    };
  }, [
    mode,
    activeEdition,
    sequenceCommand,
    isCelebratingModalOpen,
    onRevealReady,
    onSequenceComplete,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isLowPowerDevice =
      typeof navigator !== "undefined" &&
      navigator.hardwareConcurrency !== undefined &&
      navigator.hardwareConcurrency <= 4;

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isLowPowerDevice ? 1.5 : 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = livePropsRef.current.activeEdition.lighting.exposure;

    // Enable soft self-shadowing before attaching shadow flags to meshes & lights
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      `Interactive 3D intertwined sculpture — ${livePropsRef.current.activeEdition.name}`
    );
    canvas.className = "block w-full h-full touch-none";
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const envTexture = createStudioEnvironmentMap(renderer);
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    let baseCameraZ = 7.45;
    camera.position.set(0, 0, baseCameraZ);
    camera.lookAt(0, 0, 0);

    // Sculptural geometries synchronized with DEFAULT_RING_SPEC
    const ribbonGeometry = createTitaniumRibbonGeometry(
      DEFAULT_RING_SPEC.majorRadius,
      DEFAULT_RING_SPEC.minorRadius,
      0.235,
      0.125,
      0.36,
      isLowPowerDevice ? 180 : 240,
      isLowPowerDevice ? 28 : 36
    );
    const innerHaloGeometry = createTitaniumRibbonGeometry(
      1.26,
      1.26,
      0.072,
      0.056,
      0.52,
      isLowPowerDevice ? 140 : 192,
      24
    );

    const brushedTexture = createBrushedTitaniumTexture();
    const shadowTexture = createContactShadowTexture();
    const sparkTexture = createSoftSparkTexture();

    const initialEd = livePropsRef.current.activeEdition;
    const handleA = createEvolvablePBRMaterial(
      initialEd.primaryMaterial,
      brushedTexture
    );
    const handleB = createEvolvablePBRMaterial(
      initialEd.secondaryMaterial,
      brushedTexture
    );
    const handleInner = createEvolvablePBRMaterial(
      initialEd.innerRingMaterial ?? initialEd.primaryMaterial,
      brushedTexture
    );

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    const ringAMesh = new THREE.Mesh(ribbonGeometry, handleA.material);
    ringAMesh.castShadow = true;
    ringAMesh.receiveShadow = true;

    const ringBMesh = new THREE.Mesh(ribbonGeometry, handleB.material);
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
    const particleCount = isLowPowerDevice ? 140 : 260;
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

    // Phase 5 Refined Expanding 3D Energy Shockwave Ring
    const shockwaveGeo = new THREE.RingGeometry(1.9, 2.02, 96);
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialEd.impactColor),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    shockwaveMesh.visible = false;
    scene.add(shockwaveMesh);

    // Grounded Contact Shadows beneath the sculpture
    const shadowGeo = new THREE.PlaneGeometry(3.9, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: initialEd.atmosphere.shadowOpacity,
      depthWrite: false,
    });
    const leftShadow = new THREE.Mesh(shadowGeo, shadowMat);
    leftShadow.position.set(-1.46, -2.54, -0.4);
    const rightShadow = new THREE.Mesh(shadowGeo, shadowMat);
    rightShadow.position.set(1.46, -2.54, -0.4);
    scene.add(leftShadow);
    scene.add(rightShadow);

    // Studio Lighting Rig with PCFSoftShadowMap Key Light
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
    const shadowRes = isLowPowerDevice ? 512 : 1024;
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

    // Fixed-timestep Rigid-Body Hollow-Ring Physics Engine
    const physics = new InterlockedSculpturePhysics(DEFAULT_RING_SPEC);

    // Responsive sizing
    const updateSize = () => {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);

      if (camera.aspect < 0.65) {
        baseCameraZ = 12.2;
      } else if (camera.aspect < 0.95) {
        baseCameraZ = 10.2;
      } else {
        baseCameraZ = 7.45;
      }
      camera.updateProjectionMatrix();
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    // --- Coordinated Interaction State Machine ---
    let interactionState: SculptureInteractionState = "ambient";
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
      interactionState === "replay-rewind" ||
      interactionState === "evolution-prep" ||
      interactionState === "evolving";

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (isCinematicLocked() || livePropsRef.current.isCelebratingModalOpen) {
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
      updatePointerNdc(e.clientX, e.clientY);

      if (
        (interactionState !== "grabbed" && interactionState !== "dragging") ||
        (activePointerId !== null && e.pointerId !== activePointerId)
      ) {
        return;
      }

      const now = performance.now();
      const dtSec = Math.max(0.004, Math.min(0.05, (now - lastDragTimestamp) / 1000));
      lastDragTimestamp = now;

      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;

      interactionState = "dragging";
      physics.applyDragDelta(dx, dy, dtSec);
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

    // --- Sequence & Edition Orchestrator (Rewind -> Anticipation -> 6-Phase Evolution -> Reveal) ---
    let appliedCommandId = -1;
    let appliedEditionId = initialEd.id;
    let activeCommandKind: SculptureSequenceCommand["kind"] | null = null;
    let activeStage: "none" | "rewind" | "anticipation" | "forward-evolve" = "none";
    let stageElapsedMs = 0;
    let forwardDurationMs = initialEd.evolutionDurationMs;
    let forwardStyle: EvolutionStyleId = initialEd.evolutionStyle;
    let fromEdition: SculptureEdition = initialEd;
    let toEdition: SculptureEdition = initialEd;
    let impactSoundFired = false;
    let revealReadyFired = false;

    // Residual smoothed cinematic offsets so returning to resting poise is 100% seamless
    let smoothCinYaw = 0;
    let smoothCinPitch = 0;
    let smoothCinSpread = 0;
    let smoothCinTilt = 0;
    let smoothCamDolly = 0;

    const updateAtmosphereDom = (hex: string, alpha: number) => {
      if (!glowLayerRef.current) return;
      const alphaHex = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
        .toString(16)
        .padStart(2, "0");
      glowLayerRef.current.style.background = `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${alphaHex} 0%, rgba(20, 24, 28, 0.36) 52%, rgba(8, 10, 12, 0) 84%)`;
    };

    updateAtmosphereDom(
      initialEd.atmosphere.centerGlowHex,
      initialEd.atmosphere.centerGlowAlpha
    );

    const applyInstantEdition = (ed: SculptureEdition) => {
      activeStage = "none";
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
      shockwaveMesh.visible = false;
      shockwaveMat.opacity = 0;
      if (dimOverlayRef.current) dimOverlayRef.current.style.opacity = "0";
      updateAtmosphereDom(
        ed.atmosphere.centerGlowHex,
        ed.atmosphere.centerGlowAlpha
      );
      canvas.setAttribute(
        "aria-label",
        `Interactive 3D intertwined sculpture — ${ed.name}`
      );
      if (isCinematicLocked()) {
        physics.resetInteractionVelocities();
        interactionState = "returning-to-ambient";
        setCursorMode("grab");
      }
    };

    const startForwardStage = () => {
      activeStage = "forward-evolve";
      stageElapsedMs = 0;
      impactSoundFired = false;
      revealReadyFired = false;
      interactionState = "evolving";
      setCursorMode("default");
      physics.resetInteractionVelocities();

      const styleMod = EVOLUTION_STYLE_MODULES[forwardStyle];
      handleA.setTransitionPair(
        fromEdition.primaryMaterial,
        toEdition.primaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        0
      );
      handleB.setTransitionPair(
        fromEdition.secondaryMaterial,
        toEdition.secondaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        0
      );
      handleInner.setTransitionPair(
        fromEdition.innerRingMaterial ?? fromEdition.primaryMaterial,
        toEdition.innerRingMaterial ?? toEdition.primaryMaterial,
        toEdition.evolutionEdgeColor,
        toEdition.impactColor,
        styleMod.shaderStyleIndex,
        0
      );
      particleMat.color.set(toEdition.evolutionEdgeColor);
      shockwaveMat.color.set(toEdition.impactColor);

      if (fromEdition.hasInnerSovereignRing || toEdition.hasInnerSovereignRing) {
        innerRingPivot.visible = true;
      }
    };

    const startCommand = (cmd: SculptureSequenceCommand) => {
      appliedCommandId = cmd.id;
      appliedEditionId = cmd.toEdition.id;
      activeCommandKind = cmd.kind;
      fromEdition = cmd.fromEdition;
      toEdition = cmd.toEdition;
      forwardStyle = cmd.styleOverride ?? cmd.toEdition.evolutionStyle;
      forwardDurationMs = Math.max(3600, cmd.toEdition.evolutionDurationMs);

      // Cancel any ongoing drag cleanly before cinematic takes ownership
      finishDrag();
      physics.resetInteractionVelocities();

      if (cmd.kind === "snap") {
        applyInstantEdition(cmd.toEdition);
        livePropsRef.current.onSequenceComplete?.(cmd.id, "snap");
        return;
      }

      if (cmd.kind === "replay-full") {
        // Step 1-3 of Celebrate Again: Smoothly rewind current -> previous edition first
        activeStage = "rewind";
        stageElapsedMs = 0;
        impactSoundFired = false;
        interactionState = "replay-rewind";
        setCursorMode("default");

        const styleMod = EVOLUTION_STYLE_MODULES[forwardStyle];
        handleA.setTransitionPair(
          fromEdition.primaryMaterial,
          toEdition.primaryMaterial,
          toEdition.evolutionEdgeColor,
          toEdition.impactColor,
          styleMod.shaderStyleIndex,
          1.0
        );
        handleB.setTransitionPair(
          fromEdition.secondaryMaterial,
          toEdition.secondaryMaterial,
          toEdition.evolutionEdgeColor,
          toEdition.impactColor,
          styleMod.shaderStyleIndex,
          1.0
        );
        handleInner.setTransitionPair(
          fromEdition.innerRingMaterial ?? fromEdition.primaryMaterial,
          toEdition.innerRingMaterial ?? toEdition.primaryMaterial,
          toEdition.evolutionEdgeColor,
          toEdition.impactColor,
          styleMod.shaderStyleIndex,
          1.0
        );
        particleMat.color.set(fromEdition.evolutionEdgeColor);
        if (fromEdition.hasInnerSovereignRing || toEdition.hasInnerSovereignRing) {
          innerRingPivot.visible = true;
        }
        return;
      }

      startForwardStage();
    };

    // Working temporaries to keep 60fps loop zero-allocation
    const tmpKeyCol = new THREE.Color();
    const tmpRimCol = new THREE.Color();
    const tmpFillCol = new THREE.Color();
    const tmpPtrCol = new THREE.Color();
    const dstKeyCol = new THREE.Color();
    const dstRimCol = new THREE.Color();
    const dstFillCol = new THREE.Color();
    const dstPtrCol = new THREE.Color();
    const spineTmp = new THREE.Vector3();
    const transformedTmp = new THREE.Vector3();

    let ambientPhase = 0;
    let entranceProgress = 0;
    let currentScale = 0.92;
    let lastTimestamp = performance.now();
    let rafId: number | null = null;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const {
        mode: activeMode,
        activeEdition: desiredEdition,
        sequenceCommand: desiredCmd,
        isCelebratingModalOpen: modalOpen,
        onRevealReady: revealReadyCb,
        onSequenceComplete: completeCb,
      } = livePropsRef.current;

      // Dispatch new command if received
      if (desiredCmd && desiredCmd.id !== appliedCommandId) {
        startCommand(desiredCmd);
      } else if (
        activeStage === "none" &&
        desiredEdition.id !== appliedEditionId
      ) {
        applyInstantEdition(desiredEdition);
      }

      // Advance active sequence stage
      let evoFrame: EvolutionFrameKinematics = IDLE_EVOLUTION_FRAME;
      let visualBlend = 1.0;

      if (activeStage === "rewind") {
        stageElapsedMs += dt * 1000;
        const tNorm = Math.min(1, stageElapsedMs / REWIND_DURATION_MS);
        evoFrame = evaluateRewindFrame(tNorm, false);
        visualBlend = evoFrame.shaderWaveProgress;

        if (tNorm >= 1) {
          activeStage = "anticipation";
          stageElapsedMs = 0;
          interactionState = "evolution-prep";
        }
      } else if (activeStage === "anticipation") {
        stageElapsedMs += dt * 1000;
        const tNorm = Math.min(1, stageElapsedMs / ANTICIPATION_HOLD_MS);
        evoFrame = evaluateRewindFrame(tNorm, true);
        visualBlend = 0;

        if (tNorm >= 1) {
          startForwardStage();
        }
      } else if (activeStage === "forward-evolve") {
        stageElapsedMs += dt * 1000;
        const tNorm = Math.min(1, stageElapsedMs / forwardDurationMs);
        const styleMod = EVOLUTION_STYLE_MODULES[forwardStyle];
        evoFrame = styleMod.evaluateFrame(tNorm);
        visualBlend = evoFrame.shaderWaveProgress;

        // Fire synchronized subtle metallic chime right at Phase 3 Transformation Impact (~3.0s)
        if (!impactSoundFired && tNorm >= 0.42) {
          impactSoundFired = true;
          playTransformationImpactChime(toEdition.hasInnerSovereignRing);
        }

        // Synchronize seamless Celebration Reveal entrance as final settlement glides in (~90%)
        if (!revealReadyFired && tNorm >= 0.9) {
          revealReadyFired = true;
          revealReadyCb?.(appliedCommandId, activeCommandKind ?? "evolve");
        }

        if (tNorm >= 1) {
          const finishedId = appliedCommandId;
          const finishedKind = activeCommandKind ?? "evolve";
          applyInstantEdition(toEdition);
          completeCb?.(finishedId, finishedKind);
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
      const isSequencePlaying = activeStage !== "none";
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
      }

      // Advance ambient kinetic time cleanly (paused during user hold & cinematics)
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

      // Smoothly track & decay cinematic offsets so returning to ambient poise never snaps
      const cinTrackAlpha = 1 - Math.exp(-(isSequencePlaying ? 8.5 : 3.2) * dt);
      smoothCinYaw +=
        ((isSequencePlaying ? evoFrame.extraGroupYaw : 0) - smoothCinYaw) *
        cinTrackAlpha;
      smoothCinPitch +=
        ((isSequencePlaying ? evoFrame.extraGroupPitch : 0) - smoothCinPitch) *
        cinTrackAlpha;
      smoothCinSpread +=
        ((isSequencePlaying ? evoFrame.ringSeparationZ : 0) - smoothCinSpread) *
        cinTrackAlpha;
      smoothCinTilt +=
        ((isSequencePlaying ? evoFrame.ringTiltDelta : 0) - smoothCinTilt) *
        cinTrackAlpha;
      smoothCamDolly +=
        ((isSequencePlaying ? evoFrame.cameraDollyOffsetZ : 0) - smoothCamDolly) *
        cinTrackAlpha;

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

      // Entrance scale + Evolution scale
      if (entranceProgress < 1) {
        entranceProgress = Math.min(1, entranceProgress + dt * 0.72);
      }
      const easedEntrance = 1 - Math.pow(1 - entranceProgress, 3);
      const desiredScale =
        (modalOpen ? 1.035 : 0.92 + 0.08 * easedEntrance) *
        (isSequencePlaying ? evoFrame.sculptureScaleMultiplier : 1);
      currentScale += (desiredScale - currentScale) * (1 - Math.exp(-6.5 * dt));
      sculptureGroup.scale.setScalar(currentScale);

      // Update Orbital Metallic Embers / Crystalline Shards strictly when active
      if (isSequencePlaying && evoFrame.particleActivity > 0.01) {
        const posAttr = particleGeo.getAttribute(
          "position"
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const spread = 0.14 + evoFrame.morphIntensity * 0.44 + evoFrame.impactPulse * 0.22;
        const swirlSpeed = activeStage === "rewind" ? -1.4 : 1.85;

        for (let i = 0; i < particleData.count; i++) {
          const tAngle =
            particleData.baseAngles[i] +
            shaderTime * swirlSpeed * 0.35 +
            particleData.phaseOffsets[i] * 0.25;
          evalSquircleSpinePoint(
            tAngle,
            DEFAULT_RING_SPEC.majorRadius,
            DEFAULT_RING_SPEC.minorRadius,
            spineTmp
          );

          const lift =
            particleData.radialOffsets[i] *
            spread *
            (0.55 + 0.45 * Math.sin(shaderTime * 3.1 + particleData.phaseOffsets[i]));
          spineTmp.x *= 1 + lift * 0.24;
          spineTmp.y *= 1 + lift * 0.24;
          spineTmp.z =
            Math.cos(shaderTime * 2.4 + particleData.phaseOffsets[i]) * lift;

          const targetRingQuat =
            particleData.ringFlags[i] === 0
              ? physOut.ringA.quaternion
              : physOut.ringB.quaternion;
          transformedTmp.copy(spineTmp).applyQuaternion(targetRingQuat);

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

      // Phase 5 Expanding 3D Energy Shockwave Ring
      if (isSequencePlaying && evoFrame.shockwaveProgress >= 0) {
        const p = evoFrame.shockwaveProgress;
        shockwaveMesh.visible = true;
        const swScale = 0.72 + Math.pow(p, 0.72) * 1.65;
        shockwaveMesh.scale.setScalar(swScale);
        shockwaveMat.opacity = Math.sin(p * Math.PI) * 0.46;
      } else {
        shockwaveMesh.visible = false;
        shockwaveMat.opacity = 0;
      }

      // Controlled Cinematic Noise-Based Camera Shake (strictly isolated to camera layer, NEVER physics bodies!)
      const targetCamZ =
        baseCameraZ +
        smoothCamDolly +
        Math.sin(ambientPhase * 0.55) * 0.1 * motionScale;
      camera.position.z += (targetCamZ - camera.position.z) * (1 - Math.exp(-5.0 * dt));

      if (
        isSequencePlaying &&
        evoFrame.cameraShakeIntensity > 0.003 &&
        !prefersCalmerMotion
      ) {
        // Smooth organic multi-octave harmonic noise (cinematic tremor, zero random frame snapping)
        const amp = evoFrame.cameraShakeIntensity * 0.105;
        const nx =
          Math.sin(shaderTime * 29.0) * 0.52 +
          Math.sin(shaderTime * 47.3 + 1.2) * 0.31 +
          Math.cos(shaderTime * 71.1 + 2.4) * 0.17;
        const ny =
          Math.cos(shaderTime * 31.7 + 0.7) * 0.52 +
          Math.sin(shaderTime * 53.9 + 2.1) * 0.31 +
          Math.cos(shaderTime * 67.3 + 0.4) * 0.17;
        camera.position.x = nx * amp;
        camera.position.y = ny * amp;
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

      // Dynamic Contact Shadow Tracking
      const heightFactor = 1 - physOut.groupPosition.y * 0.55;
      leftShadow.scale.setScalar(heightFactor);
      rightShadow.scale.setScalar(heightFactor);

      // Smooth Studio Lighting, Atmosphere & Dimming Interpolation
      const fromL = fromEdition.lighting;
      const toL = editionForMotion.lighting;
      const boost = isSequencePlaying ? evoFrame.lightBoost : 1.0;

      tmpKeyCol.set(fromL.keyColor);
      dstKeyCol.set(toL.keyColor);
      keyLight.color.copy(tmpKeyCol).lerp(dstKeyCol, visualBlend);
      keyLight.intensity =
        THREE.MathUtils.lerp(fromL.keyIntensity, toL.keyIntensity, visualBlend) *
        boost;

      tmpRimCol.set(fromL.rimColor);
      dstRimCol.set(toL.rimColor);
      rimLight.color.copy(tmpRimCol).lerp(dstRimCol, visualBlend);
      rimLight.intensity =
        THREE.MathUtils.lerp(fromL.rimIntensity, toL.rimIntensity, visualBlend) *
        boost;

      tmpFillCol.set(fromL.fillColor);
      dstFillCol.set(toL.fillColor);
      fillLight.color.copy(tmpFillCol).lerp(dstFillCol, visualBlend);
      fillLight.intensity = THREE.MathUtils.lerp(
        fromL.fillIntensity,
        toL.fillIntensity,
        visualBlend
      );

      tmpPtrCol.set(fromL.pointerLightColor);
      dstPtrCol.set(toL.pointerLightColor);
      pointerLight.color.copy(tmpPtrCol).lerp(dstPtrCol, visualBlend);
      pointerLight.intensity =
        THREE.MathUtils.lerp(
          fromL.pointerLightIntensity,
          toL.pointerLightIntensity,
          visualBlend
        ) * boost;

      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        fromL.exposure,
        toL.exposure,
        visualBlend
      );

      shadowMat.opacity =
        THREE.MathUtils.lerp(
          fromEdition.atmosphere.shadowOpacity,
          editionForMotion.atmosphere.shadowOpacity,
          visualBlend
        ) * Math.min(1, heightFactor);

      if (dimOverlayRef.current) {
        dimOverlayRef.current.style.opacity = isSequencePlaying
          ? evoFrame.environmentDim.toFixed(3)
          : "0";
      }

      if (isSequencePlaying) {
        updateAtmosphereDom(
          editionForMotion.atmosphere.centerGlowHex,
          THREE.MathUtils.lerp(
            fromEdition.atmosphere.centerGlowAlpha,
            editionForMotion.atmosphere.centerGlowAlpha,
            visualBlend
          ) +
            evoFrame.impactPulse * 0.24
        );
      }

      renderer.render(scene, camera);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        finishDrag();
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      document.removeEventListener("mouseleave", onPointerLeaveWindow);
      window.removeEventListener("blur", onWindowBlur);
      motionQuery.removeEventListener("change", onMotionPrefChange);
      document.removeEventListener("visibilitychange", handleVisibility);

      ribbonGeometry.dispose();
      innerHaloGeometry.dispose();
      particleGeo.dispose();
      shockwaveGeo.dispose();
      shadowGeo.dispose();
      handleA.material.dispose();
      handleB.material.dispose();
      handleInner.material.dispose();
      particleMat.dispose();
      shockwaveMat.dispose();
      shadowMat.dispose();
      brushedTexture.dispose();
      shadowTexture.dispose();
      sparkTexture.dispose();
      envTexture.dispose();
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
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <svg
          viewBox="0 0 600 420"
          className="w-[82vw] max-w-[760px] opacity-85"
          aria-label={activeEdition.name}
        >
          <defs>
            <linearGradient id="fallbackGradA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={activeEdition.primaryMaterial.attenuationOrSheenColor}
              />
              <stop offset="55%" stopColor={activeEdition.primaryMaterial.color} />
              <stop offset="100%" stopColor="#14181C" />
            </linearGradient>
            <linearGradient id="fallbackGradB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop
                offset="0%"
                stopColor={activeEdition.secondaryMaterial.attenuationOrSheenColor}
              />
              <stop offset="55%" stopColor={activeEdition.secondaryMaterial.color} />
              <stop offset="100%" stopColor="#14181C" />
            </linearGradient>
          </defs>
          <ellipse
            cx="300"
            cy="210"
            rx="225"
            ry="134"
            transform="rotate(-35 300 210)"
            fill="none"
            stroke="url(#fallbackGradA)"
            strokeWidth="34"
          />
          <ellipse
            cx="300"
            cy="210"
            rx="225"
            ry="134"
            transform="rotate(35 300 210)"
            fill="none"
            stroke="url(#fallbackGradB)"
            strokeWidth="34"
          />
        </svg>
      </div>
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
        className="pointer-events-none absolute inset-0 bg-[#040507] opacity-0 transition-opacity duration-300"
        aria-hidden="true"
      />
      <div ref={containerRef} className="relative w-full h-full" />
    </div>
  );
}
