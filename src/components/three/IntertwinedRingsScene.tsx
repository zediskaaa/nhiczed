"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  EVOLUTION_STYLE_MODULES,
  IDLE_EVOLUTION_FRAME,
} from "@/editions/evolution-choreography";
import { createEvolvablePBRMaterial } from "@/editions/pbr-evolution-shader";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import type { CountdownMode } from "@/lib/timepiece-engine";

export interface IntertwinedRingsSceneProps {
  mode: CountdownMode;
  targetEdition: SculptureEdition;
  sourceEdition: SculptureEdition;
  /** Incrementing > 0 triggers the 5-phase evolution from `sourceEdition` -> `targetEdition`. */
  evolutionRunId: number;
  /** Optional dev-studio override to test a specific evolution style on any edition. */
  evolutionStyleOverride?: EvolutionStyleId | null;
  isCelebratingModalOpen: boolean;
  onEvolutionComplete?: (completedEditionId: string) => void;
}

/**
 * Generates a procedural C∞-smooth sculptural rounded-squircle ribbon BufferGeometry.
 */
function createTitaniumRibbonGeometry(
  majorRadius = 2.92,
  minorRadius = 1.76,
  halfWidth = 0.245,
  halfDepth = 0.13,
  cantAngleRad = 0.38,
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

  const evalSpine = (t: number, out: THREE.Vector3) => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const x = majorRadius * ct * (1 + 0.105 * st * st);
    const y = minorRadius * st * (1 + 0.105 * ct * ct);
    out.set(x, y, 0);
  };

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

    evalSpine(t, pCurr);
    evalSpine(t - eps, pPrev);
    evalSpine(t + eps, pNext);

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

      const localW = halfWidth * cp * (1 + 0.16 * sp * sp);
      const localD = halfDepth * sp * (1 + 0.16 * cp * cp);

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

  // Weld seam normals so reflections never break across the loop closure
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
    grad.addColorStop(0, "rgba(0, 0, 0, 0.68)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.3)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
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

  // Multi-panel studio softbox rig for high-contrast sculptural metallic reflections
  addLightPanel(15, 5.5, 0xf0f2f4, 2.45, [-3.8, 8.8, 6.2], [0, 0, 0]);
  addLightPanel(5.5, 13.5, 0xc6cdd2, 1.95, [9.2, 1.8, 4.6], [0, 0, 0]);
  addLightPanel(6.5, 11.5, 0x8b969c, 1.2, [-9.6, -1.6, 3.6], [0, 0, 0]);
  addLightPanel(16, 8, 0x30383d, 0.68, [0, -8.8, 2.2], [0, 0, 0]);
  addLightPanel(12, 4.5, 0xd8dfe4, 1.55, [0, 5.8, -8.2], [0, 0, 0]);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  disposables.forEach((d) => d.dispose());
  pmrem.dispose();

  return renderTarget.texture;
}

function softClampAngle(angle: number, limit: number): number {
  return Math.tanh(angle / limit) * limit;
}

export function IntertwinedRingsScene({
  mode,
  targetEdition,
  sourceEdition,
  evolutionRunId,
  evolutionStyleOverride = null,
  isCelebratingModalOpen,
  onEvolutionComplete,
}: IntertwinedRingsSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isDraggingCursor, setIsDraggingCursor] = useState(false);

  const livePropsRef = useRef({
    mode,
    targetEdition,
    sourceEdition,
    evolutionRunId,
    evolutionStyleOverride,
    isCelebratingModalOpen,
    onEvolutionComplete,
  });

  useEffect(() => {
    livePropsRef.current = {
      mode,
      targetEdition,
      sourceEdition,
      evolutionRunId,
      evolutionStyleOverride,
      isCelebratingModalOpen,
      onEvolutionComplete,
    };
  }, [
    mode,
    targetEdition,
    sourceEdition,
    evolutionRunId,
    evolutionStyleOverride,
    isCelebratingModalOpen,
    onEvolutionComplete,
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
    renderer.toneMappingExposure = targetEdition.lighting.exposure;

    // Enable real soft self-shadowing between interlocked rings BEFORE setting mesh shadow flags
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      `Interactive 3D intertwined sculpture — ${targetEdition.name}`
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

    // Primary & Secondary Sculptural Geometries + Sovereign Inner Anniversary Ring Geometry
    const ribbonGeometry = createTitaniumRibbonGeometry(
      2.92,
      1.76,
      0.245,
      0.13,
      0.38,
      isLowPowerDevice ? 180 : 240,
      isLowPowerDevice ? 28 : 36
    );
    const innerHaloGeometry = createTitaniumRibbonGeometry(
      1.72,
      1.72,
      0.075,
      0.058,
      0.52,
      isLowPowerDevice ? 144 : 192,
      24
    );

    const brushedTexture = createBrushedTitaniumTexture();
    const shadowTexture = createContactShadowTexture();

    const initialEdition = livePropsRef.current.targetEdition;

    const handleA = createEvolvablePBRMaterial(
      initialEdition.primaryMaterial,
      brushedTexture
    );
    const handleB = createEvolvablePBRMaterial(
      initialEdition.secondaryMaterial,
      brushedTexture
    );
    const handleInner = createEvolvablePBRMaterial(
      initialEdition.innerRingMaterial ?? initialEdition.primaryMaterial,
      brushedTexture
    );

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Ring A (`\` diagonal, Over at Top, Under at Bottom)
    const ringAPivot = new THREE.Group();
    const ringAMesh = new THREE.Mesh(ribbonGeometry, handleA.material);
    ringAMesh.castShadow = true;
    ringAMesh.receiveShadow = true;
    ringAMesh.rotation.z = THREE.MathUtils.degToRad(-35.5);
    ringAPivot.rotation.x = THREE.MathUtils.degToRad(16.8);
    ringAPivot.rotation.y = THREE.MathUtils.degToRad(-5.5);
    ringAPivot.add(ringAMesh);

    // Ring B (`/` diagonal, Under at Top, Over at Bottom)
    const ringBPivot = new THREE.Group();
    const ringBMesh = new THREE.Mesh(ribbonGeometry, handleB.material);
    ringBMesh.castShadow = true;
    ringBMesh.receiveShadow = true;
    ringBMesh.rotation.z = THREE.MathUtils.degToRad(35.5);
    ringBPivot.rotation.x = THREE.MathUtils.degToRad(-16.8);
    ringBPivot.rotation.y = THREE.MathUtils.degToRad(5.5);
    ringBPivot.add(ringBMesh);

    // Sovereign 3rd Inner Filigree Ring (for October 3 Anniversary & Crystal editions)
    const innerRingPivot = new THREE.Group();
    const innerRingMesh = new THREE.Mesh(innerHaloGeometry, handleInner.material);
    innerRingMesh.castShadow = true;
    innerRingMesh.receiveShadow = true;
    innerRingPivot.visible = initialEdition.hasInnerSovereignRing;
    innerRingPivot.scale.setScalar(initialEdition.hasInnerSovereignRing ? 1 : 0.001);
    innerRingPivot.add(innerRingMesh);

    sculptureGroup.add(ringAPivot);
    sculptureGroup.add(ringBPivot);
    sculptureGroup.add(innerRingPivot);

    // Grounded Contact Shadows that respond dynamically to sculpture levitation & yaw
    const shadowGeo = new THREE.PlaneGeometry(3.9, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: initialEdition.atmosphere.shadowOpacity,
      depthWrite: false,
    });
    const leftShadow = new THREE.Mesh(shadowGeo, shadowMat);
    leftShadow.position.set(-1.46, -2.52, -0.4);
    const rightShadow = new THREE.Mesh(shadowGeo, shadowMat);
    rightShadow.position.set(1.46, -2.52, -0.4);
    scene.add(leftShadow);
    scene.add(rightShadow);

    // Studio Lighting Rig with Shadow-Casting Key Light
    const fillLight = new THREE.AmbientLight(
      new THREE.Color(initialEdition.lighting.fillColor),
      initialEdition.lighting.fillIntensity
    );
    scene.add(fillLight);

    const keyLight = new THREE.DirectionalLight(
      new THREE.Color(initialEdition.lighting.keyColor),
      initialEdition.lighting.keyIntensity
    );
    keyLight.position.set(-3.8, 5.6, 6.2);
    keyLight.castShadow = true;
    const shadowRes = isLowPowerDevice ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 1.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4.2;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.radius = 3.5;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      new THREE.Color(initialEdition.lighting.rimColor),
      initialEdition.lighting.rimIntensity
    );
    rimLight.position.set(5.4, -2.2, 3.8);
    scene.add(rimLight);

    const pointerLight = new THREE.PointLight(
      new THREE.Color(initialEdition.lighting.pointerLightColor),
      initialEdition.lighting.pointerLightIntensity,
      18,
      1.5
    );
    pointerLight.position.set(0, 0.6, 4.6);
    scene.add(pointerLight);

    // Responsive sizing
    const updateSize = () => {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);

      if (camera.aspect < 0.65) {
        baseCameraZ = 12.1;
      } else if (camera.aspect < 0.95) {
        baseCameraZ = 10.1;
      } else {
        baseCameraZ = 7.45;
      }
      camera.updateProjectionMatrix();
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    // --- Interactive Cursor Parallax + Drag-to-Inspect with Inertia & Momentum ---
    const targetPointer = { x: 0, y: 0 };
    const smoothPointer = { x: 0, y: 0 };

    let isDragging = false;
    let activePointerId: number | null = null;
    let lastDragX = 0;
    let lastDragY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let velYaw = 0;
    let velPitch = 0;
    let timeSinceRelease = 99;

    const updateNormalizedPointer = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      targetPointer.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      isDragging = true;
      setIsDraggingCursor(true);
      activePointerId = e.pointerId;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      velYaw = 0;
      velPitch = 0;
      timeSinceRelease = 0;
      updateNormalizedPointer(e.clientX, e.clientY);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointers
      }
    };

    const onPointerMoveWindow = (e: PointerEvent) => {
      updateNormalizedPointer(e.clientX, e.clientY);

      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) {
        return;
      }

      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;

      const sensitivity = 0.0062;
      const deltaYaw = dx * sensitivity;
      const deltaPitch = dy * sensitivity;

      dragYaw = softClampAngle(dragYaw + deltaYaw, 2.35);
      dragPitch = softClampAngle(dragPitch + deltaPitch, 0.92);

      // Track instantaneous release velocity
      velYaw = deltaYaw * 42;
      velPitch = deltaPitch * 42;
    };

    const endDrag = (e: PointerEvent) => {
      if (!isDragging) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      isDragging = false;
      setIsDraggingCursor(false);
      activePointerId = null;
      timeSinceRelease = 0;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    };

    const onPointerLeaveDocument = () => {
      if (!isDragging) {
        targetPointer.x = 0;
        targetPointer.y = 0;
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMoveWindow, { passive: true });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    document.addEventListener("mouseleave", onPointerLeaveDocument);

    // Reduced Motion Query: gently dampens speed rather than freezing the 3D scene
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersCalmerMotion = motionQuery.matches;
    const onMotionPrefChange = (e: MediaQueryListEvent) => {
      prefersCalmerMotion = e.matches;
    };
    motionQuery.addEventListener("change", onMotionPrefChange);

    // --- Edition & 5-Phase Evolution State Machine ---
    let appliedEditionId = initialEdition.id;
    let appliedRunId = livePropsRef.current.evolutionRunId;
    let isEvolving = false;
    let evolutionElapsedMs = 0;
    let activeEvolutionDurationMs = initialEdition.evolutionDurationMs;
    let activeEvolutionStyle: EvolutionStyleId = initialEdition.evolutionStyle;
    let evolvingFromEdition: SculptureEdition = initialEdition;
    let evolvingToEdition: SculptureEdition = initialEdition;

    const updateAtmosphereDom = (
      hex: string,
      alpha: number
    ) => {
      if (!glowLayerRef.current) return;
      glowLayerRef.current.style.background = `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${Math.round(
        Math.min(1, Math.max(0, alpha)) * 255
      )
        .toString(16)
        .padStart(2, "0")} 0%, rgba(20, 24, 28, 0.36) 52%, rgba(8, 10, 12, 0) 84%)`;
    };

    updateAtmosphereDom(
      initialEdition.atmosphere.centerGlowHex,
      initialEdition.atmosphere.centerGlowAlpha
    );

    const beginEvolution = (
      fromEd: SculptureEdition,
      toEd: SculptureEdition,
      styleOverride: EvolutionStyleId | null
    ) => {
      evolvingFromEdition = fromEd;
      evolvingToEdition = toEd;
      activeEvolutionStyle = styleOverride ?? toEd.evolutionStyle;
      activeEvolutionDurationMs = Math.max(2800, toEd.evolutionDurationMs);
      evolutionElapsedMs = 0;
      isEvolving = true;

      const styleMod = EVOLUTION_STYLE_MODULES[activeEvolutionStyle];
      handleA.setTransitionPair(
        fromEd.primaryMaterial,
        toEd.primaryMaterial,
        toEd.evolutionEdgeColor,
        styleMod.shaderStyleIndex
      );
      handleB.setTransitionPair(
        fromEd.secondaryMaterial,
        toEd.secondaryMaterial,
        toEd.evolutionEdgeColor,
        styleMod.shaderStyleIndex
      );
      handleInner.setTransitionPair(
        fromEd.innerRingMaterial ?? fromEd.primaryMaterial,
        toEd.innerRingMaterial ?? toEd.primaryMaterial,
        toEd.evolutionEdgeColor,
        styleMod.shaderStyleIndex
      );

      if (fromEd.hasInnerSovereignRing || toEd.hasInnerSovereignRing) {
        innerRingPivot.visible = true;
      }

      canvas.setAttribute(
        "aria-label",
        `Interactive 3D intertwined sculpture evolving into ${toEd.name}`
      );
    };

    const snapToEdition = (ed: SculptureEdition) => {
      isEvolving = false;
      evolvingFromEdition = ed;
      evolvingToEdition = ed;
      handleA.setInstantSpec(ed.primaryMaterial);
      handleB.setInstantSpec(ed.secondaryMaterial);
      handleInner.setInstantSpec(ed.innerRingMaterial ?? ed.primaryMaterial);
      innerRingPivot.visible = ed.hasInnerSovereignRing;
      innerRingPivot.scale.setScalar(ed.hasInnerSovereignRing ? 1 : 0.001);
      updateAtmosphereDom(
        ed.atmosphere.centerGlowHex,
        ed.atmosphere.centerGlowAlpha
      );
      canvas.setAttribute(
        "aria-label",
        `Interactive 3D intertwined sculpture — ${ed.name}`
      );
    };

    // Check if an initial evolution run was already requested at mount
    if (appliedRunId > 0) {
      beginEvolution(
        livePropsRef.current.sourceEdition,
        livePropsRef.current.targetEdition,
        livePropsRef.current.evolutionStyleOverride ?? null
      );
      appliedEditionId = livePropsRef.current.targetEdition.id;
    }

    // Working color temporaries to avoid per-frame allocations
    const tmpKeyColor = new THREE.Color();
    const tmpRimColor = new THREE.Color();
    const tmpFillColor = new THREE.Color();
    const tmpPtrColor = new THREE.Color();
    const targetKeyColor = new THREE.Color();
    const targetRimColor = new THREE.Color();
    const targetFillColor = new THREE.Color();
    const targetPtrColor = new THREE.Color();

    let entranceProgress = 0;
    let kineticPhase = 0;
    let currentScale = 0.92;
    let lastNow = performance.now();
    let rafId: number | null = null;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      const rawDt = (now - lastNow) / 1000;
      lastNow = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const {
        mode: currentMode,
        targetEdition: desiredEdition,
        sourceEdition: desiredSource,
        evolutionRunId: desiredRunId,
        evolutionStyleOverride: desiredStyleOverride,
        isCelebratingModalOpen: modalOpen,
        onEvolutionComplete: completeCb,
      } = livePropsRef.current;

      // Detect new evolution trigger OR instant edition switch
      if (desiredRunId !== appliedRunId && desiredRunId > 0) {
        appliedRunId = desiredRunId;
        appliedEditionId = desiredEdition.id;
        beginEvolution(
          desiredSource,
          desiredEdition,
          desiredStyleOverride ?? null
        );
      } else if (desiredEdition.id !== appliedEditionId && !isEvolving) {
        appliedEditionId = desiredEdition.id;
        snapToEdition(desiredEdition);
      }

      // Evaluate 5-Phase Evolution Kinematics
      let evoFrame = IDLE_EVOLUTION_FRAME;
      if (isEvolving) {
        evolutionElapsedMs += dt * 1000;
        const tNorm = Math.min(1, evolutionElapsedMs / activeEvolutionDurationMs);
        const styleMod = EVOLUTION_STYLE_MODULES[activeEvolutionStyle];
        evoFrame = styleMod.evaluateFrame(tNorm);

        handleA.uniforms.uWaveProgress.value = evoFrame.shaderWaveProgress;
        handleA.uniforms.uAwakening.value = evoFrame.awakeningEnergy;
        handleA.uniforms.uMorphIntensity.value = evoFrame.morphIntensity;
        handleA.uniforms.uRevealSweep.value = evoFrame.revealSweep;

        handleB.uniforms.uWaveProgress.value = evoFrame.shaderWaveProgress;
        handleB.uniforms.uAwakening.value = evoFrame.awakeningEnergy;
        handleB.uniforms.uMorphIntensity.value = evoFrame.morphIntensity;
        handleB.uniforms.uRevealSweep.value = evoFrame.revealSweep;

        handleInner.uniforms.uWaveProgress.value = evoFrame.shaderWaveProgress;
        handleInner.uniforms.uAwakening.value = evoFrame.awakeningEnergy;
        handleInner.uniforms.uMorphIntensity.value = evoFrame.morphIntensity * 0.5;
        handleInner.uniforms.uRevealSweep.value = evoFrame.revealSweep;

        // Sovereign 3rd inner ring emergence / retraction
        if (evolvingToEdition.hasInnerSovereignRing && !evolvingFromEdition.hasInnerSovereignRing) {
          innerRingPivot.visible = true;
          innerRingPivot.scale.setScalar(Math.max(0.001, evoFrame.innerRingReveal));
        } else if (!evolvingToEdition.hasInnerSovereignRing && evolvingFromEdition.hasInnerSovereignRing) {
          const retract = 1 - evoFrame.innerRingReveal;
          innerRingPivot.scale.setScalar(Math.max(0.001, retract));
          if (retract <= 0.01) innerRingPivot.visible = false;
        }

        if (tNorm >= 1) {
          snapToEdition(evolvingToEdition);
          completeCb?.(evolvingToEdition.id);
        }
      }

      const activeEd = isEvolving ? evolvingToEdition : desiredEdition;
      const motionScale = prefersCalmerMotion ? 0.42 : 1.0;

      // Smooth pointer interpolation
      const ptrLerp = 1 - Math.exp(-4.2 * dt);
      smoothPointer.x += (targetPointer.x - smoothPointer.x) * ptrLerp;
      smoothPointer.y += (targetPointer.y - smoothPointer.y) * ptrLerp;

      // Cursor-responsive directional specular highlight
      pointerLight.position.x = smoothPointer.x * 4.2;
      pointerLight.position.y = smoothPointer.y * 2.9 + 0.5;
      keyLight.position.x = -3.8 + smoothPointer.x * 1.1;
      keyLight.position.y = 5.6 + smoothPointer.y * 0.8;

      // Drag momentum, inertia, and seamless blend back to ambient resting state
      if (!isDragging) {
        timeSinceRelease += dt;
        dragYaw = softClampAngle(dragYaw + velYaw * dt, 2.45);
        dragPitch = softClampAngle(dragPitch + velPitch * dt, 0.96);

        const friction = Math.exp(-3.4 * dt);
        velYaw *= friction;
        velPitch *= friction;

        // After coasting settles (~0.9s), smoothly blend back into ambient orientation
        if (timeSinceRelease > 0.85) {
          const returnRate = 1 - Math.exp(-0.95 * dt);
          dragYaw *= 1 - returnRate;
          dragPitch *= 1 - returnRate;
        }
      }

      // Cinematic entrance ease-out
      if (entranceProgress < 1) {
        entranceProgress = Math.min(1, entranceProgress + dt * 0.72);
      }
      const easedEntrance = 1 - Math.pow(1 - entranceProgress, 3);

      // Advance continuous kinetic time
      const celebBoost = modalOpen ? 1.38 : currentMode === "celebration" ? 1.16 : 1.0;
      const kin = activeEd.kinematics;
      kineticPhase += dt * celebBoost * motionScale;

      const uTimeVal = kineticPhase * 2.2;
      handleA.uniforms.uTime.value = uTimeVal;
      handleB.uniforms.uTime.value = uTimeVal;
      handleInner.uniforms.uTime.value = uTimeVal;

      // Multi-axis suspended kinetic sculpture motion + cursor parallax + drag offset + evolution choreography
      const ambientYaw =
        Math.sin(kineticPhase * kin.orbitSpeed * 2.2) * kin.yawAmplitude +
        Math.sin(kineticPhase * kin.orbitSpeed * 0.95) * 0.22;
      const ambientPitch =
        Math.cos(kineticPhase * kin.orbitSpeed * 1.65) * kin.pitchAmplitude +
        Math.sin(kineticPhase * kin.orbitSpeed * 0.7) * 0.08;
      const ambientRoll =
        Math.sin(kineticPhase * kin.orbitSpeed * 1.15) * 0.095;

      const levitationY =
        Math.sin(kineticPhase * 0.85) * kin.floatAmplitude * motionScale;

      sculptureGroup.position.y = levitationY;
      sculptureGroup.rotation.y =
        ambientYaw +
        smoothPointer.x * 0.19 +
        dragYaw +
        evoFrame.extraGroupYaw;
      sculptureGroup.rotation.x =
        ambientPitch -
        smoothPointer.y * 0.14 +
        dragPitch +
        evoFrame.extraGroupPitch;
      sculptureGroup.rotation.z = ambientRoll;

      // Independent counter-harmonic movements of each interconnected ring (bounded safely within Z-clearance)
      const indPulse = kineticPhase * kin.independentPulseSpeed * 2.4;
      ringAMesh.rotation.z =
        THREE.MathUtils.degToRad(-35.5) + Math.sin(indPulse) * 0.115;
      ringBMesh.rotation.z =
        THREE.MathUtils.degToRad(35.5) - Math.cos(indPulse * 0.92) * 0.115;

      ringAPivot.rotation.x =
        THREE.MathUtils.degToRad(16.8) +
        Math.sin(indPulse * 0.76) * 0.075 +
        evoFrame.extraRingATilt;
      ringBPivot.rotation.x =
        THREE.MathUtils.degToRad(-16.8) -
        Math.sin(indPulse * 0.76) * 0.075 +
        evoFrame.extraRingBTilt;

      ringAPivot.rotation.y =
        THREE.MathUtils.degToRad(-5.5) + Math.cos(indPulse * 0.64) * 0.085;
      ringBPivot.rotation.y =
        THREE.MathUtils.degToRad(5.5) - Math.cos(indPulse * 0.64) * 0.085;

      // Physical separation during Phase 3 Evolution
      ringAPivot.position.z = evoFrame.ringSeparationZ;
      ringBPivot.position.z = -evoFrame.ringSeparationZ;

      // Sovereign 3rd inner ring independent gyroscope precession
      if (innerRingPivot.visible) {
        innerRingPivot.rotation.y = kineticPhase * 0.42;
        innerRingPivot.rotation.x =
          THREE.MathUtils.degToRad(52) + Math.sin(indPulse * 0.8) * 0.18;
      }

      // Scale & Camera Dolly breathing
      const desiredScale =
        (modalOpen ? 1.04 : 0.92 + 0.08 * easedEntrance) *
        evoFrame.sculptureScaleMultiplier;
      currentScale += (desiredScale - currentScale) * ptrLerp;
      sculptureGroup.scale.setScalar(currentScale);

      const targetCamZ =
        baseCameraZ +
        evoFrame.cameraDollyOffsetZ +
        Math.sin(kineticPhase * 0.55) * 0.12 * motionScale;
      camera.position.z += (targetCamZ - camera.position.z) * ptrLerp;

      // Dynamic Contact Shadow response to sculpture levitation & yaw
      const heightFactor = 1 - levitationY * 0.55;
      const yawSpread = Math.cos(sculptureGroup.rotation.y * 0.5);
      leftShadow.position.x = -1.46 * yawSpread;
      rightShadow.position.x = 1.46 * yawSpread;
      leftShadow.scale.setScalar(heightFactor);
      rightShadow.scale.setScalar(heightFactor);

      // Smooth Lighting & Tone-Mapping Interpolation across Editions & Evolution Boost
      const lightBlend = isEvolving ? evoFrame.shaderWaveProgress : 1;
      const fromLight = evolvingFromEdition.lighting;
      const toLight = activeEd.lighting;

      tmpKeyColor.set(fromLight.keyColor);
      targetKeyColor.set(toLight.keyColor);
      keyLight.color.copy(tmpKeyColor).lerp(targetKeyColor, lightBlend);
      keyLight.intensity =
        THREE.MathUtils.lerp(fromLight.keyIntensity, toLight.keyIntensity, lightBlend) *
        evoFrame.lightBoost;

      tmpRimColor.set(fromLight.rimColor);
      targetRimColor.set(toLight.rimColor);
      rimLight.color.copy(tmpRimColor).lerp(targetRimColor, lightBlend);
      rimLight.intensity =
        THREE.MathUtils.lerp(fromLight.rimIntensity, toLight.rimIntensity, lightBlend) *
        evoFrame.lightBoost;

      tmpFillColor.set(fromLight.fillColor);
      targetFillColor.set(toLight.fillColor);
      fillLight.color.copy(tmpFillColor).lerp(targetFillColor, lightBlend);
      fillLight.intensity = THREE.MathUtils.lerp(
        fromLight.fillIntensity,
        toLight.fillIntensity,
        lightBlend
      );

      tmpPtrColor.set(fromLight.pointerLightColor);
      targetPtrColor.set(toLight.pointerLightColor);
      pointerLight.color.copy(tmpPtrColor).lerp(targetPtrColor, lightBlend);
      pointerLight.intensity =
        THREE.MathUtils.lerp(
          fromLight.pointerLightIntensity,
          toLight.pointerLightIntensity,
          lightBlend
        ) * evoFrame.lightBoost;

      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        fromLight.exposure,
        toLight.exposure,
        lightBlend
      );

      shadowMat.opacity =
        THREE.MathUtils.lerp(
          evolvingFromEdition.atmosphere.shadowOpacity,
          activeEd.atmosphere.shadowOpacity,
          lightBlend
        ) *
        Math.min(1, heightFactor);

      if (isEvolving) {
        updateAtmosphereDom(
          activeEd.atmosphere.centerGlowHex,
          THREE.MathUtils.lerp(
            evolvingFromEdition.atmosphere.centerGlowAlpha,
            activeEd.atmosphere.centerGlowAlpha,
            lightBlend
          )
        );
      }

      renderer.render(scene, camera);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMoveWindow);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      document.removeEventListener("mouseleave", onPointerLeaveDocument);
      motionQuery.removeEventListener("change", onMotionPrefChange);
      document.removeEventListener("visibilitychange", handleVisibility);

      ribbonGeometry.dispose();
      innerHaloGeometry.dispose();
      shadowGeo.dispose();
      handleA.material.dispose();
      handleB.material.dispose();
      handleInner.material.dispose();
      shadowMat.dispose();
      brushedTexture.dispose();
      shadowTexture.dispose();
      envTexture.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
    // Scene initializes once and responds smoothly to all prop updates via livePropsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglFailed) {
    // Visually polished sculptural SVG fallback for devices without WebGL
    return (
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <svg
          viewBox="0 0 600 420"
          className="w-[82vw] max-w-[760px] opacity-85"
          aria-label={targetEdition.name}
        >
          <defs>
            <linearGradient id="fallbackGradA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={targetEdition.primaryMaterial.attenuationOrSheenColor} />
              <stop offset="55%" stopColor={targetEdition.primaryMaterial.color} />
              <stop offset="100%" stopColor="#14181C" />
            </linearGradient>
            <linearGradient id="fallbackGradB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={targetEdition.secondaryMaterial.attenuationOrSheenColor} />
              <stop offset="55%" stopColor={targetEdition.secondaryMaterial.color} />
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

  return (
    <div
      className={`absolute inset-0 w-full h-full overflow-hidden ${
        isDraggingCursor ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {/* Dynamic Edition Studio Atmosphere Glow */}
      <div
        ref={glowLayerRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
        aria-hidden="true"
      />
      <div ref={containerRef} className="relative w-full h-full" />
    </div>
  );
}
