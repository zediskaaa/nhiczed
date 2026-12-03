"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type {
  RingGlowCommand,
  SculptureSequenceCommand,
} from "@/components/three/IntertwinedRingsScene";
import type { SculptureEdition } from "@/editions/types";
import { cinematicAudio } from "@/lib/cinematic-audio";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  evalRingSpinePoint,
  type ArchitecturalRingSpec,
} from "@/lib/sculpture-geometry";
import {
  InterlockedSculpturePhysics,
  type SculptureInteractionState,
} from "@/lib/sculpture-physics";
import { computeResponsiveHeroCameraZ } from "@/lib/webgl-compat";

interface SculptureCanvas2DFallbackProps {
  theme?: "dark" | "light";
  activeEdition: SculptureEdition;
  sequenceCommand?: SculptureSequenceCommand | null;
  ringGlowCommand?: RingGlowCommand | null;
  isCelebratingModalOpen: boolean;
  onEntranceHudReady?: () => void;
  onEntranceComplete?: () => void;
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

interface SegmentDrawItem {
  ringId: "zed" | "nhic";
  depth: number;
  lx1: number;
  ly1: number;
  rx1: number;
  ry1: number;
  lx2: number;
  ly2: number;
  rx2: number;
  ry2: number;
  tx: number;
  ty: number;
  lightFactor: number;
  specular: number;
  rim: number;
  crestShift: number;
  loopAngle: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(
  r: number,
  g: number,
  b: number,
  a = 1
): string {
  const cr = Math.min(255, Math.max(0, Math.round(r)));
  const cg = Math.min(255, Math.max(0, Math.round(g)));
  const cb = Math.min(255, Math.max(0, Math.round(b)));
  return a >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.min(1, Math.max(0, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

/**
 * Interactive 60fps 3D-Projected HTML5 Canvas Metallic Renderer
 * ----------------------------------------------------------------------------
 * Activates automatically ONLY when a browser/device strictly blocks WebGL2
 * (e.g. Brave iOS strict Shields, iOS Lockdown Mode, or older iPadOS < 15).
 *
 * Uses the EXACT shared Option IV CAD geometry (`OUTER_RING_SPEC`, `INNER_RING_SPEC`)
 * and 120Hz `InterlockedSculpturePhysics` engine so iOS users still experience:
 *   • True 3D Hopf over/under depth-sorted interlocking rings
 *   • Multi-pass studio metallic lighting, specular crests & brushed rim highlights
 *   • Continuous clockwise orbital flow matching the Motion Diagram
 *   • Full 3D touch-drag rotation with smooth inertial release
 *   • Interactive ZED / NHIC wordmark glow highlights
 */
export function SculptureCanvas2DFallback({
  theme = "dark",
  activeEdition,
  sequenceCommand = null,
  ringGlowCommand = null,
  isCelebratingModalOpen,
  onEntranceHudReady,
  onEntranceComplete,
  onRevealReady,
  onSequenceComplete,
}: SculptureCanvas2DFallbackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing">("grab");

  const propsRef = useRef({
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
    propsRef.current = {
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Reveal HUD cleanly after a brief poetic 650ms fade-in (never stalls 3.4s)
    const hudTimer = setTimeout(() => {
      propsRef.current.onEntranceHudReady?.();
    }, 520);
    const doneTimer = setTimeout(() => {
      propsRef.current.onEntranceComplete?.();
    }, 1100);

    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    let interactionState: SculptureInteractionState = "ambient";
    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastDragTime = performance.now();
    const pointerNdc = { x: 0, y: 0 };

    const updateSize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      cinematicAudio.unlock();
      if (propsRef.current.isCelebratingModalOpen) return;
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      lastDragTime = performance.now();
      physics.beginGrab();
      interactionState = "grabbed";
      setCursorMode("grabbing");
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic event errors
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (
        (e.pointerType === "mouse" || activePointerId === e.pointerId) &&
        rect.width > 0 &&
        rect.height > 0
      ) {
        pointerNdc.x = THREE.MathUtils.clamp(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -1,
          1
        );
        pointerNdc.y = THREE.MathUtils.clamp(
          -(((e.clientY - rect.top) / rect.height) * 2 - 1),
          -1,
          1
        );
      }
      if (
        (interactionState !== "grabbed" && interactionState !== "dragging") ||
        (activePointerId !== null && e.pointerId !== activePointerId)
      ) {
        return;
      }
      const now = performance.now();
      const dtSec = Math.max(0.004, Math.min(0.05, (now - lastDragTime) / 1000));
      lastDragTime = now;
      const dx = THREE.MathUtils.clamp(e.clientX - lastX, -88, 88);
      const dy = THREE.MathUtils.clamp(e.clientY - lastY, -88, 88);
      lastX = e.clientX;
      lastY = e.clientY;
      interactionState = "dragging";
      physics.applyDragDelta(dx, dy, dtSec);
    };

    const onActiveTouchMove = (e: TouchEvent) => {
      if (activePointerId !== null && e.cancelable) {
        e.preventDefault();
      }
    };

    const finishDrag = (e?: PointerEvent) => {
      if (interactionState !== "grabbed" && interactionState !== "dragging") return;
      if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
      const id = activePointerId;
      activePointerId = null;
      physics.releaseGrab();
      interactionState = "released";
      setCursorMode("grab");
      if (id !== null) {
        try {
          if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        } catch {
          // Ignore
        }
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("touchmove", onActiveTouchMove, { passive: false });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    window.visualViewport?.addEventListener("resize", updateSize);
    window.addEventListener("orientationchange", updateSize);

    // Reusable 3D math scratch objects (zero per-frame GC churn)
    const groupMat = new THREE.Matrix4();
    const ringMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    const normalMat = new THREE.Matrix3();
    const unitScale = new THREE.Vector3(1, 1, 1);

    const keyDir = new THREE.Vector3(-0.48, 0.68, 0.56).normalize();
    const rimDir = new THREE.Vector3(0.68, -0.32, 0.66).normalize();
    const viewDir = new THREE.Vector3(0, 0, 1);
    const halfKey = new THREE.Vector3().addVectors(keyDir, viewDir).normalize();
    const halfRim = new THREE.Vector3().addVectors(rimDir, viewDir).normalize();

    const pC = new THREE.Vector3();
    const pP = new THREE.Vector3();
    const pN = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const n2 = new THREE.Vector3();
    const wPos = new THREE.Vector3();
    const wTan = new THREE.Vector3();
    const wRad = new THREE.Vector3();
    const wBin = new THREE.Vector3();
    const surfNorm = new THREE.Vector3();

    let ambientPhase = 0;
    let lastNow = performance.now();
    let fadeAlpha = 0;
    let appliedGlowId = -1;
    let appliedCmdId = -1;
    let activeSeq: {
      id: number;
      kind: SculptureSequenceCommand["kind"];
      openModal: boolean;
      elapsed: number;
      duration: number;
      revealFired: boolean;
      fromEd: SculptureEdition;
      toEd: SculptureEdition;
    } | null = null;
    let zedGlowElapsed = -1;
    let nhicGlowElapsed = -1;
    let rafId: number | null = null;

    // Smooth color transitions when changing monthly editions
    let smoothPrimary = hexToRgb(propsRef.current.activeEdition.primaryMaterial.color);
    let smoothPrimarySheen = hexToRgb(
      propsRef.current.activeEdition.primaryMaterial.attenuationOrSheenColor
    );
    let smoothSecondary = hexToRgb(propsRef.current.activeEdition.secondaryMaterial.color);
    let smoothSecondarySheen = hexToRgb(
      propsRef.current.activeEdition.secondaryMaterial.attenuationOrSheenColor
    );

    const SEGMENTS_OUTER = 112;
    const SEGMENTS_INNER = 96;
    const drawList: SegmentDrawItem[] = [];

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      fadeAlpha = Math.min(1, fadeAlpha + dt * 1.35);

      const {
        activeEdition: ed,
        sequenceCommand: seqCmd,
        ringGlowCommand: glowCmd,
        isCelebratingModalOpen: modalOpen,
        onRevealReady: revealCb,
        onSequenceComplete: completeCb,
      } = propsRef.current;

      // Support full Celebrate / Guess / Celebrate Again flow cleanly even when WebGL2 is blocked
      if (seqCmd && seqCmd.id > appliedCmdId) {
        appliedCmdId = seqCmd.id;
        if (seqCmd.kind === "snap") {
          activeSeq = null;
          completeCb?.(seqCmd.id, "snap");
        } else {
          activeSeq = {
            id: seqCmd.id,
            kind: seqCmd.kind,
            openModal: seqCmd.openModalOnReveal ?? seqCmd.kind === "replay-full",
            elapsed: 0,
            duration: 2.2,
            revealFired: false,
            fromEd: seqCmd.fromEdition,
            toEd: seqCmd.toEdition,
          };
          zedGlowElapsed = 0;
          nhicGlowElapsed = 0;
          cinematicAudio.playEvolutionSequence(seqCmd.toEdition, {
            rewindDurationSec: 0,
            forwardDurationSec: 2.2,
            impactNorm: 0.3,
            rippleReleaseNorm: 0.65,
            resolveNorm: 0.88,
          });
        }
      }

      let seqYaw = 0;
      let seqPitch = 0;
      let displayEd = ed;
      if (activeSeq) {
        activeSeq.elapsed += dt;
        const u = Math.min(1, activeSeq.elapsed / activeSeq.duration);
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        seqYaw = Math.sin(eased * Math.PI) * 1.15;
        seqPitch = Math.sin(eased * Math.PI) * 0.28;
        displayEd = u < 0.48 ? activeSeq.fromEd : activeSeq.toEd;

        if (!activeSeq.revealFired && u >= 0.88) {
          activeSeq.revealFired = true;
          revealCb?.(activeSeq.id, activeSeq.kind, activeSeq.openModal);
        }
        if (u >= 1) {
          const doneId = activeSeq.id;
          const doneKind = activeSeq.kind;
          activeSeq = null;
          completeCb?.(doneId, doneKind);
        }
      }

      if (glowCmd && glowCmd.id > appliedGlowId) {
        appliedGlowId = glowCmd.id;
        if (glowCmd.target === "zed" || glowCmd.target === "both") zedGlowElapsed = 0;
        if (glowCmd.target === "nhic" || glowCmd.target === "both") nhicGlowElapsed = 0;
      }

      if (zedGlowElapsed >= 0) {
        zedGlowElapsed += dt;
        if (zedGlowElapsed >= 2.2) zedGlowElapsed = -1;
      }
      if (nhicGlowElapsed >= 0) {
        nhicGlowElapsed += dt;
        if (nhicGlowElapsed >= 2.2) nhicGlowElapsed = -1;
      }

      const evalGlow = (elapsed: number) => {
        if (elapsed < 0 || elapsed >= 2.2) return { power: 0, sweep: 0 };
        const u = elapsed / 2.2;
        const att = Math.min(1, u / 0.16);
        const dec = u <= 0.35 ? 1 : Math.pow(1 - (u - 0.35) / 0.65, 2.0);
        return {
          power: att * att * (3 - 2 * att) * dec,
          sweep: -Math.PI * 0.4 + (1 - Math.pow(1 - u, 2.2)) * Math.PI * 2.1,
        };
      };
      const zedGlow = evalGlow(zedGlowElapsed);
      const nhicGlow = evalGlow(nhicGlowElapsed);

      if (
        (interactionState === "released" || interactionState === "returning-to-ambient") &&
        physics.isSettledInAmbient()
      ) {
        interactionState = modalOpen ? "celebration" : "ambient";
      } else if (interactionState === "ambient" && modalOpen) {
        interactionState = "celebration";
      } else if (interactionState === "celebration" && !modalOpen) {
        interactionState = "ambient";
      }

      if (interactionState === "ambient" || interactionState === "celebration") {
        ambientPhase += dt * (modalOpen ? 1.2 : 1.0);
      }

      const kin = ed.kinematics;
      const physOut = physics.step({
        dt,
        state: interactionState,
        ambientPhase,
        orbitSpeed: kin.orbitSpeed,
        yawAmplitude: kin.yawAmplitude,
        pitchAmplitude: kin.pitchAmplitude,
        independentPulseSpeed: kin.independentPulseSpeed,
        floatAmplitude: kin.floatAmplitude,
        motionScale: 1,
        pointerX: pointerNdc.x,
        pointerY: pointerNdc.y,
        cinematicGroupYaw: seqYaw,
        cinematicGroupPitch: seqPitch,
        cinematicRingSpreadZ: activeSeq ? 0.16 : 0,
        cinematicRingTiltDelta: activeSeq ? 0.14 : 0,
      });

      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h =
        parent?.clientHeight ||
        window.visualViewport?.height ||
        window.innerHeight;
      const aspect = w / Math.max(1, h);
      const camZ = computeResponsiveHeroCameraZ(aspect, h, 45);
      const focal = (h * 0.5) / Math.tan(THREE.MathUtils.degToRad(45 * 0.5));

      // Smoothly lerp material colors on edition change
      const colLerp = 1 - Math.exp(-5.0 * dt);
      smoothPrimary = mixRgb(smoothPrimary, hexToRgb(displayEd.primaryMaterial.color), colLerp);
      smoothPrimarySheen = mixRgb(
        smoothPrimarySheen,
        hexToRgb(displayEd.primaryMaterial.attenuationOrSheenColor),
        colLerp
      );
      smoothSecondary = mixRgb(smoothSecondary, hexToRgb(displayEd.secondaryMaterial.color), colLerp);
      smoothSecondarySheen = mixRgb(
        smoothSecondarySheen,
        hexToRgb(displayEd.secondaryMaterial.attenuationOrSheenColor),
        colLerp
      );

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = fadeAlpha;

      const isLight = propsRef.current.theme === "light";

      // Build 3D transforms & project both rings into depth-sorted metallic segments
      groupMat.compose(physOut.groupPosition, physOut.groupQuaternion, unitScale);
      drawList.length = 0;

      // Real-time 2-ring accurate studio floor shadow (projects exact live 3D ring spines onto y = floorY)
      const baseFloorY = -2.66;
      const drawAccurateRingShadow = (
        spec: ArchitecturalRingSpec,
        pose: { position: THREE.Vector3; quaternion: THREE.Quaternion },
        segCount: number
      ) => {
        ringMat.compose(pose.position, pose.quaternion, unitScale);
        worldMat.multiplyMatrices(groupMat, ringMat);

        const sPts: Array<{ x: number; y: number; h: number; wPx: number }> = [];
        for (let i = 0; i <= segCount; i++) {
          const t = (i / segCount) * Math.PI * 2;
          evalRingSpinePoint(t, spec.majorRadius, spec.minorRadius, spec.ovalFullness, pC);
          wPos.copy(pC).applyMatrix4(worldMat);

          const hAbove = Math.max(0, wPos.y - baseFloorY);
          const sxW = wPos.x + hAbove * 0.11;
          const szW = wPos.z - hAbove * 0.21;
          const dist = Math.max(1.2, camZ - szW);
          const persp = focal / dist;
          const px = w * 0.5 + sxW * persp;
          const py = h * 0.5 - baseFloorY * persp;
          const bandPx = Math.max(3, spec.halfWidth * 2 * persp);
          sPts.push({ x: px, y: py, h: hAbove, wPx: bandPx });
        }

        const shadowTint = isLight ? [34, 30, 26] : [4, 5, 7];
        const baseOp = ed.atmosphere.shadowOpacity * (isLight ? 0.42 : 0.72);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let i = 0; i < segCount; i++) {
          const a = sPts[i];
          const b = sPts[i + 1];
          const hMid = (a.h + b.h) * 0.5;
          const wMid = (a.wPx + b.wPx) * 0.5;
          const nearW = Math.pow(Math.max(0, 1 - hMid / 2.25), 1.55);
          const fullW = Math.pow(Math.max(0, 1 - hMid / 5.8), 0.75);
          if (fullW <= 0.01) continue;

          // Broad softbox penumbra stroke
          ctx.strokeStyle = rgbStr(
            shadowTint[0],
            shadowTint[1],
            shadowTint[2],
            baseOp * fullW * 0.18
          );
          ctx.lineWidth = wMid * (1.7 + hMid * 0.42);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Tight near-floor contact core hugging the lower ring arcs
          if (nearW > 0.02) {
            ctx.strokeStyle = rgbStr(
              shadowTint[0],
              shadowTint[1],
              shadowTint[2],
              baseOp * nearW * 0.34
            );
            ctx.lineWidth = wMid * (0.95 + hMid * 0.16);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      };

      drawAccurateRingShadow(OUTER_RING_SPEC, physOut.ringA, 64);
      drawAccurateRingShadow(INNER_RING_SPEC, physOut.ringB, 52);

      const projectRing = (
        spec: ArchitecturalRingSpec,
        pose: { position: THREE.Vector3; quaternion: THREE.Quaternion },
        segCount: number
      ) => {
        ringMat.compose(pose.position, pose.quaternion, unitScale);
        worldMat.multiplyMatrices(groupMat, ringMat);
        normalMat.setFromMatrix4(worldMat);

        const raw: Array<{
          x: number;
          y: number;
          z: number;
          halfPx: number;
          light: number;
          spec: number;
          rim: number;
          crestShift: number;
          ang: number;
        }> = [];
        const eps = 1e-4;

        for (let i = 0; i < segCount; i++) {
          const t = (i / segCount) * Math.PI * 2;
          evalRingSpinePoint(t, spec.majorRadius, spec.minorRadius, spec.ovalFullness, pC);
          evalRingSpinePoint(t - eps, spec.majorRadius, spec.minorRadius, spec.ovalFullness, pP);
          evalRingSpinePoint(t + eps, spec.majorRadius, spec.minorRadius, spec.ovalFullness, pN);

          tan.subVectors(pN, pP).normalize();
          n2.set(tan.y, -tan.x, 0).normalize();

          wPos.copy(pC).applyMatrix4(worldMat);
          const dist = Math.max(1.2, camZ - wPos.z);
          const persp = focal / dist;
          const sx = w * 0.5 + wPos.x * persp;
          const sy = h * 0.5 - wPos.y * persp;

          wTan.copy(tan).applyMatrix3(normalMat).normalize();
          wRad.copy(n2).applyMatrix3(normalMat).normalize();
          wBin.set(0, 0, 1).applyMatrix3(normalMat).normalize();

          const tLen = Math.hypot(wTan.x, -wTan.y) || 1;
          const perpX = wTan.y / tLen;
          const perpY = wTan.x / tLen;

          // Apparent rounded-oblong cross-section half-width in screen pixels
          const compW = Math.abs(wRad.x * perpX - wRad.y * perpY) * spec.halfWidth;
          const compD = Math.abs(wBin.x * perpX - wBin.y * perpY) * spec.halfDepth;
          const halfPx = Math.max(2.8, Math.hypot(compW, compD) * 1.06 * persp);

          // Blended front-facing 3D metallic surface normal for studio shading
          surfNorm
            .copy(wRad)
            .multiplyScalar(0.58)
            .addScaledVector(wBin, wBin.z >= 0 ? 0.82 : -0.82)
            .normalize();
          if (surfNorm.z < 0) surfNorm.negate();

          const ndotlKey = Math.max(0, surfNorm.dot(keyDir));
          const ndotlRim = Math.max(0, surfNorm.dot(rimDir));
          const specKey = Math.pow(Math.max(0.0001, surfNorm.dot(halfKey)), 18);
          const specRim = Math.pow(Math.max(0.0001, surfNorm.dot(halfRim)), 14);
          const fresnel = Math.pow(Math.max(0.0001, 1 - Math.min(1, Math.abs(surfNorm.z))), 2.1);

          // Dynamic studio specular ridge position across the sculpted bevel
          const keyCross = THREE.MathUtils.clamp(
            perpX * keyDir.x - perpY * keyDir.y,
            -1,
            1
          );
          const crestShift = 0.5 - keyCross * 0.16;

          raw.push({
            x: sx,
            y: sy,
            z: wPos.z,
            halfPx,
            light: 0.28 + ndotlKey * 0.66 + ndotlRim * 0.3,
            spec: Math.min(1, specKey * 1.15 + specRim * 0.55),
            rim: fresnel,
            crestShift,
            ang: t,
          });
        }

        // Compute continuous shared miter edge vertices around the closed ring loop
        // so adjacent quads meet seamlessly with ZERO rounded endcaps & ZERO stripes!
        const edges: Array<{ lx: number; ly: number; rx: number; ry: number }> = [];
        for (let i = 0; i < segCount; i++) {
          const prev = raw[(i - 1 + segCount) % segCount];
          const cur = raw[i];
          const next = raw[(i + 1) % segCount];
          const tx = next.x - prev.x;
          const ty = next.y - prev.y;
          const tLen = Math.hypot(tx, ty) || 1;
          const nx = -ty / tLen;
          const ny = tx / tLen;
          edges.push({
            lx: cur.x + nx * cur.halfPx,
            ly: cur.y + ny * cur.halfPx,
            rx: cur.x - nx * cur.halfPx,
            ry: cur.y - ny * cur.halfPx,
          });
        }

        for (let i = 0; i < segCount; i++) {
          const iNext = (i + 1) % segCount;
          const a = raw[i];
          const b = raw[iNext];
          const ea = edges[i];
          const eb = edges[iNext];
          const segDx = b.x - a.x;
          const segDy = b.y - a.y;
          const segLen = Math.hypot(segDx, segDy) || 1;

          drawList.push({
            ringId: spec.id,
            depth: (a.z + b.z) * 0.5,
            lx1: ea.lx,
            ly1: ea.ly,
            rx1: ea.rx,
            ry1: ea.ry,
            lx2: eb.lx,
            ly2: eb.ly,
            rx2: eb.rx,
            ry2: eb.ry,
            tx: segDx / segLen,
            ty: segDy / segLen,
            lightFactor: (a.light + b.light) * 0.5,
            specular: (a.spec + b.spec) * 0.5,
            rim: (a.rim + b.rim) * 0.5,
            crestShift: (a.crestShift + b.crestShift) * 0.5,
            loopAngle: a.ang,
          });
        }
      };

      projectRing(OUTER_RING_SPEC, physOut.ringA, SEGMENTS_OUTER);
      projectRing(INNER_RING_SPEC, physOut.ringB, SEGMENTS_INNER);

      // Strict back-to-front painter's sort -> authentic 3D Hopf over/under weave!
      drawList.sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < drawList.length; i++) {
        const seg = drawList[i];
        const isOuter = seg.ringId === "zed";
        const baseRgb = isOuter ? smoothPrimary : smoothSecondary;
        const sheenRgb = isOuter ? smoothPrimarySheen : smoothSecondarySheen;
        const glowState = isOuter ? zedGlow : nhicGlow;

        let glowBoost = 0;
        if (glowState.power > 0.005) {
          const diff = Math.atan2(
            Math.sin(seg.loopAngle - glowState.sweep),
            Math.cos(seg.loopAngle - glowState.sweep)
          );
          const ribbon = Math.exp(-Math.pow(diff / 0.72, 2));
          glowBoost = (0.28 + ribbon * 0.72) * glowState.power;
        }

        // Depth-aware studio contrast (far arcs slightly deeper, front arcs brighter)
        const depthShade = THREE.MathUtils.clamp(
          0.78 + (seg.depth + 1.5) * 0.14,
          0.56,
          1.15
        );
        const shade = Math.min(1.28, seg.lightFactor * depthShade);

        const darkEdge: [number, number, number] = [
          baseRgb[0] * 0.22,
          baseRgb[1] * 0.21,
          baseRgb[2] * 0.22,
        ];
        const midShadow: [number, number, number] = [
          baseRgb[0] * (shade * 0.62),
          baseRgb[1] * (shade * 0.62),
          baseRgb[2] * (shade * 0.64),
        ];
        const bodyMid: [number, number, number] = [
          baseRgb[0] * (shade * 0.96) + sheenRgb[0] * (seg.rim * 0.18 + glowBoost * 0.36),
          baseRgb[1] * (shade * 0.96) + sheenRgb[1] * (seg.rim * 0.18 + glowBoost * 0.36),
          baseRgb[2] * (shade * 0.96) + sheenRgb[2] * (seg.rim * 0.18 + glowBoost * 0.36),
        ];
        const brightCrest = mixRgb(
          sheenRgb,
          [255, 253, 248],
          Math.min(1, 0.24 + seg.specular * 0.72 + glowBoost * 0.5)
        );
        const rimCatch = mixRgb(
          bodyMid,
          sheenRgb,
          Math.min(1, 0.32 + seg.rim * 0.45 + glowBoost * 0.4)
        );

        // Seamless cross-section studio metallic gradient across the sculpted bar width
        const midLx = (seg.lx1 + seg.lx2) * 0.5;
        const midLy = (seg.ly1 + seg.ly2) * 0.5;
        const midRx = (seg.rx1 + seg.rx2) * 0.5;
        const midRy = (seg.ry1 + seg.ry2) * 0.5;

        const grad = ctx.createLinearGradient(midLx, midLy, midRx, midRy);
        const cPos = THREE.MathUtils.clamp(seg.crestShift, 0.28, 0.72);
        grad.addColorStop(0.0, rgbStr(darkEdge[0], darkEdge[1], darkEdge[2]));
        grad.addColorStop(0.14, rgbStr(midShadow[0], midShadow[1], midShadow[2]));
        grad.addColorStop(Math.max(0.18, cPos - 0.16), rgbStr(bodyMid[0], bodyMid[1], bodyMid[2]));
        grad.addColorStop(cPos, rgbStr(brightCrest[0], brightCrest[1], brightCrest[2]));
        grad.addColorStop(Math.min(0.84, cPos + 0.18), rgbStr(bodyMid[0], bodyMid[1], bodyMid[2]));
        grad.addColorStop(0.92, rgbStr(rimCatch[0], rimCatch[1], rimCatch[2]));
        grad.addColorStop(1.0, rgbStr(darkEdge[0], darkEdge[1], darkEdge[2]));

        // Extend 0.75px along tangent to eliminate any sub-pixel anti-aliasing seams between quads
        const pad = 0.75;
        const px = seg.tx * pad;
        const py = seg.ty * pad;

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(seg.lx1 - px, seg.ly1 - py);
        ctx.lineTo(seg.rx1 - px, seg.ry1 - py);
        ctx.lineTo(seg.rx2 + px, seg.ry2 + py);
        ctx.lineTo(seg.lx2 + px, seg.ly2 + py);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        finishDrag();
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      clearTimeout(hudTimer);
      clearTimeout(doneTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.visualViewport?.removeEventListener("resize", updateSize);
      window.removeEventListener("orientationchange", updateSize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("touchmove", onActiveTouchMove);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const isLightMode = theme === "light";
  const glowHex = activeEdition.atmosphere.centerGlowHex;
  const glowAlpha = Math.round(
    Math.min(
      1,
      Math.max(0, activeEdition.atmosphere.centerGlowAlpha * (isLightMode ? 0.36 : 1))
    ) * 255
  )
    .toString(16)
    .padStart(2, "0");

  return (
    <div
      className={`absolute inset-0 w-full h-full overflow-hidden ${
        cursorMode === "grabbing" ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
        style={{
          background: isLightMode
            ? `radial-gradient(ellipse 56% 52% at 50% 50%, ${glowHex}${glowAlpha} 0%, rgba(243, 241, 236, 0.2) 54%, rgba(243, 241, 236, 0) 84%)`
            : `radial-gradient(ellipse 56% 52% at 50% 50%, ${glowHex}${glowAlpha} 0%, rgba(20, 24, 28, 0.36) 52%, rgba(8, 10, 12, 0) 84%)`,
        }}
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Interactive 3D intertwined sculpture — ${activeEdition.name}`}
        className="block w-full h-full touch-none"
      />
    </div>
  );
}
