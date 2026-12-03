"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  createSculptedRingGeometry,
  evalRingSpinePoint,
  projectSculptureOrthographic,
} from "@/lib/sculpture-geometry";
import {
  INITIAL_NHIC_ORBIT_PHI,
  INITIAL_NHIC_SELF_SPIN_PSI,
  computeInnerRingOrbitInOuterFrame,
} from "@/lib/sculpture-physics";
import {
  computeOptimalPixelRatio,
  createCompatibleWebGLRenderer,
} from "@/lib/webgl-compat";

export type BlueprintFocusedRing = "nhic" | "zed" | null;

export interface BlueprintRingCanvasProps {
  focusedRing: BlueprintFocusedRing;
  /** Runs the WebGL animation loop only while the Concept sheet is open. */
  isActive?: boolean;
  theme?: "dark" | "light";
  /**
   * Direct zero-re-render callback streaming live projected SVG viewBox (600×492)
   * anchor coordinates on the moving Outer Ring (ZED) and Inner Ring (NHIC).
   */
  onAnchorsFrame?: (
    outerX: number,
    outerY: number,
    innerX: number,
    innerY: number
  ) => void;
}

/** Shared camera constants so SVG callout leader anchors project 1:1 onto the 3D CAD rings. */
export const BLUEPRINT_CAMERA_FOV_DEG = 36;
export const BLUEPRINT_CAMERA_Z_DESKTOP = 11.25;
export const BLUEPRINT_CAMERA_Z_MOBILE = 13.0;
export const BLUEPRINT_CAMERA_Y = 0.04;

const SVG_W = 600;
const SVG_H = 492;
const OUTER_ELBOW_X = 146;
const OUTER_ELBOW_Y = 72;
const INNER_ELBOW_X = 454;
const INNER_ELBOW_Y = 196;

const BLUEPRINT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BLUEPRINT_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uPassSign;
  uniform float uEmphasis;
  uniform float uLightMode;
  uniform vec2 uGridCount;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal) * uPassSign;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // 1. Crisp derivative-filtered CAD wireframe quad topology (zero moire aliasing)
    vec2 gridCoord = vUv * uGridCount;
    vec2 gridDeriv = max(fwidth(gridCoord), vec2(0.0001));
    vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / gridDeriv;
    float wireLine = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);
    vec2 majorCoord = gridCoord * 0.25;
    vec2 majorDeriv = max(fwidth(majorCoord), vec2(0.0001));
    vec2 majorDist = abs(fract(majorCoord - 0.5) - 0.5) / majorDeriv;
    float majorLine = 1.0 - min(min(majorDist.x, majorDist.y), 1.0);

    // 2. Holographic architectural Fresnel rim luminescence
    float fresnelSoft = pow(max(0.0001, 1.0 - ndotv), 1.95);
    float fresnelCrisp = pow(max(0.0001, 1.0 - ndotv), 4.1);

    // 3. Directional blueprint studio crests
    vec3 L1 = normalize(vec3(-0.62, 0.72, 0.65));
    vec3 L2 = normalize(vec3(-0.52, -0.68, 0.56));
    vec3 L3 = normalize(vec3(0.76, 0.16, 0.52));

    float crest1 = pow(max(0.0001, dot(N, normalize(L1 + V))), 12.0);
    float crest2 = pow(max(0.0001, dot(N, normalize(L2 + V))), 10.0);
    float crest3 = pow(max(0.0001, dot(N, normalize(L3 + V))), 14.0);
    float studioCrest = crest1 * 0.92 + crest2 * 0.58 + crest3 * 0.36;

    // 4. Restrained periodic grazing light sweep across the sculpture
    float sweepCycle = mod(uTime * 0.135, 1.0);
    float sweepCenter = -2.2 + sweepCycle * 4.8;
    float diagCoord = vWorldPos.x * 0.62 + vWorldPos.y * 0.52;
    float sweepDelta = (diagCoord - sweepCenter) / 0.52;
    float sweepGlow = exp(-(sweepDelta * sweepDelta)) * 0.28;

    float isFront = step(0.0, uPassSign);

    // Dark Mode Blueprint Palette (luminous ice-blue on deep navy)
    vec3 deepBlueprint = vec3(0.08, 0.24, 0.52);
    vec3 wireBlue = vec3(0.42, 0.73, 1.0);
    vec3 iceWhite = vec3(0.88, 0.96, 1.0);

    vec3 darkBackCol =
      deepBlueprint * 0.42 +
      wireBlue * (wireLine * 0.26 + majorLine * 0.14 + fresnelSoft * 0.25);

    vec3 darkFrontCol =
      deepBlueprint * (0.28 + 0.22 * ndotv) +
      wireBlue * (wireLine * 0.46 + majorLine * 0.22 + fresnelSoft * 0.62) +
      iceWhite * (fresnelCrisp * 0.96 + studioCrest * 0.78 + sweepGlow * (0.45 + 0.55 * fresnelSoft));

    vec3 darkCol = mix(darkBackCol, darkFrontCol, isFront) * uEmphasis;
    float darkAlpha = clamp(
      mix(
        (0.14 + wireLine * 0.16 + fresnelSoft * 0.18) * uEmphasis,
        (0.18 + wireLine * 0.34 + majorLine * 0.14 + fresnelSoft * 0.62 + fresnelCrisp * 0.35 + studioCrest * 0.36) * uEmphasis,
        isFront
      ),
      0.0,
      0.95
    );

    // Light Mode Architectural Whiteprint Palette (crisp Prussian-cobalt ink on porcelain drafting paper)
    vec3 paperTint = vec3(0.76, 0.85, 0.96);
    vec3 cobaltInk = vec3(0.09, 0.27, 0.56);
    vec3 deepPrussian = vec3(0.04, 0.14, 0.34);

    vec3 lightBackCol = mix(paperTint, cobaltInk, clamp(wireLine * 0.45 + majorLine * 0.25 + fresnelSoft * 0.38, 0.0, 1.0));
    vec3 lightFrontCol = mix(
      mix(paperTint, cobaltInk, clamp(0.16 + wireLine * 0.56 + majorLine * 0.28 + fresnelSoft * 0.55, 0.0, 1.0)),
      deepPrussian,
      clamp(fresnelCrisp * 0.78, 0.0, 0.85)
    );
    lightFrontCol = mix(lightFrontCol, vec3(0.97, 0.99, 1.0), clamp(studioCrest * 0.48 + sweepGlow * 0.42, 0.0, 0.52));

    float emphasisScale = clamp(uEmphasis, 0.45, 1.35);
    vec3 lightCol = mix(lightBackCol, lightFrontCol, isFront);
    float lightAlpha = clamp(
      mix(
        (0.12 + wireLine * 0.18 + fresnelSoft * 0.22) * emphasisScale,
        (0.22 + wireLine * 0.44 + majorLine * 0.22 + fresnelSoft * 0.65 + fresnelCrisp * 0.34) * emphasisScale,
        isFront
      ),
      0.0,
      0.94
    );

    gl_FragColor = vec4(
      mix(darkCol, lightCol, uLightMode),
      mix(darkAlpha, lightAlpha, uLightMode)
    );
  }
`;

export function BlueprintRingCanvas({
  focusedRing,
  isActive = true,
  theme = "dark",
  onAnchorsFrame,
}: BlueprintRingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef<BlueprintFocusedRing>(focusedRing);
  const themeRef = useRef<"dark" | "light">(theme);
  const isActiveRef = useRef<boolean>(isActive);
  const setLoopActiveRef = useRef<((active: boolean) => void) | null>(null);
  const anchorsCallbackRef = useRef(onAnchorsFrame);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    focusedRef.current = focusedRing;
  }, [focusedRing]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    isActiveRef.current = isActive;
    setLoopActiveRef.current?.(isActive);
  }, [isActive]);

  useEffect(() => {
    anchorsCallbackRef.current = onAnchorsFrame;
  }, [onAnchorsFrame]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const compat = createCompatibleWebGLRenderer({
      antialias: true,
      alpha: true,
      preferHighPerformance: false,
    });
    if (!compat) {
      setWebglFallback(true);
      return;
    }
    const { renderer, qualityProfile } = compat;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.className = "block w-full h-full";
    canvas.setAttribute(
      "aria-label",
      "3D blueprint wireframe rendering of the intertwined ZED outer ring (Ø 240 mm, t = 8 mm) and NHIC inner ring (Ø 180 mm, t = 5 mm) moving in counter-rotating dual orbits"
    );
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      BLUEPRINT_CAMERA_FOV_DEG,
      SVG_W / SVG_H,
      0.1,
      60
    );
    camera.position.set(0, BLUEPRINT_CAMERA_Y, BLUEPRINT_CAMERA_Z_DESKTOP);
    camera.lookAt(0, 0, 0);

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Exact shared Option IV CAD geometries — 1:1 twin of the Hero 3D PBR sculpture!
    // Outer Ring = ZED (Ø 240 mm, t = 8 mm) | Inner Ring = NHIC (Ø 180 mm, t = 5 mm)
    const outerGeo = createSculptedRingGeometry(OUTER_RING_SPEC, {
      curveSegments: Math.min(180, qualityProfile.outerCurveSegments),
      profileSegments: Math.min(28, qualityProfile.outerProfileSegments),
      uRepeat: 1,
    });
    const innerGeo = createSculptedRingGeometry(INNER_RING_SPEC, {
      curveSegments: Math.min(160, qualityProfile.innerCurveSegments),
      profileSegments: Math.min(24, qualityProfile.innerProfileSegments),
      uRepeat: 1,
    });

    const outerShared = {
      uTime: { value: 0 },
      uEmphasis: { value: 1.0 },
      uLightMode: { value: themeRef.current === "light" ? 1.0 : 0.0 },
      uGridCount: { value: new THREE.Vector2(72, 14) },
    };
    const innerShared = {
      uTime: { value: 0 },
      uEmphasis: { value: 1.0 },
      uLightMode: { value: themeRef.current === "light" ? 1.0 : 0.0 },
      uGridCount: { value: new THREE.Vector2(56, 12) },
    };

    const makePassMat = (
      shared: typeof outerShared,
      passSign: number
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uPassSign: { value: passSign },
        },
        vertexShader: BLUEPRINT_VERTEX_SHADER,
        fragmentShader: BLUEPRINT_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        depthTest: true,
        side: passSign > 0 ? THREE.FrontSide : THREE.BackSide,
      });

    const outerBackMat = makePassMat(outerShared, -1);
    const outerFrontMat = makePassMat(outerShared, 1);
    const innerBackMat = makePassMat(innerShared, -1);
    const innerFrontMat = makePassMat(innerShared, 1);

    const outerPivot = new THREE.Group();
    outerPivot.rotation.set(
      OUTER_RING_SPEC.equilibrium.rotationRad[0],
      OUTER_RING_SPEC.equilibrium.rotationRad[1],
      OUTER_RING_SPEC.equilibrium.rotationRad[2],
      "XYZ"
    );
    outerPivot.position.set(
      OUTER_RING_SPEC.equilibrium.position[0],
      OUTER_RING_SPEC.equilibrium.position[1],
      OUTER_RING_SPEC.equilibrium.position[2]
    );
    const outerBackMesh = new THREE.Mesh(outerGeo, outerBackMat);
    const outerFrontMesh = new THREE.Mesh(outerGeo, outerFrontMat);
    outerBackMesh.renderOrder = 1;
    outerFrontMesh.renderOrder = 3;
    outerPivot.add(outerBackMesh, outerFrontMesh);

    const innerPivot = new THREE.Group();
    const innerBackMesh = new THREE.Mesh(innerGeo, innerBackMat);
    const innerFrontMesh = new THREE.Mesh(innerGeo, innerFrontMat);
    innerBackMesh.renderOrder = 2;
    innerFrontMesh.renderOrder = 4;
    innerPivot.add(innerBackMesh, innerFrontMesh);

    // Reusable scratch transforms matching the exact Hero counter-rotating dual-orbit kinematics
    const innerLocalPos = new THREE.Vector3();
    const innerLocalQuat = new THREE.Quaternion();
    const applyInnerOrbitPose = (orbitPhi: number, selfSpinPsi: number) => {
      computeInnerRingOrbitInOuterFrame(
        OUTER_RING_SPEC,
        INNER_RING_SPEC,
        orbitPhi,
        selfSpinPsi,
        0,
        0,
        innerLocalPos,
        innerLocalQuat
      );
      innerPivot.position
        .copy(innerLocalPos)
        .applyQuaternion(outerPivot.quaternion)
        .add(outerPivot.position);
      innerPivot.quaternion.multiplyQuaternions(
        outerPivot.quaternion,
        innerLocalQuat
      );
    };
    applyInnerOrbitPose(INITIAL_NHIC_ORBIT_PHI, INITIAL_NHIC_SELF_SPIN_PSI);

    sculptureGroup.add(outerPivot, innerPivot);

    // Pre-sample centerline spine rings for zero-allocation real-time callout anchor tracking
    const outerSpineLocal: THREE.Vector3[] = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      outerSpineLocal.push(
        evalRingSpinePoint(
          t,
          OUTER_RING_SPEC.majorRadius,
          OUTER_RING_SPEC.minorRadius,
          OUTER_RING_SPEC.ovalFullness,
          new THREE.Vector3()
        )
      );
    }
    const innerSpineLocal: THREE.Vector3[] = [];
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * Math.PI * 2;
      innerSpineLocal.push(
        evalRingSpinePoint(
          t,
          INNER_RING_SPEC.majorRadius,
          INNER_RING_SPEC.minorRadius,
          INNER_RING_SPEC.ovalFullness,
          new THREE.Vector3()
        )
      );
    }
    const projTmp = new THREE.Vector3();

    let smoothOuterX = 184.2;
    let smoothOuterY = 118.8;
    let smoothInnerX = 406.9;
    let smoothInnerY = 240.7;

    const projectNearestAnchor = (
      localPts: THREE.Vector3[],
      worldMatrix: THREE.Matrix4,
      targetX: number,
      targetY: number
    ): [number, number] => {
      let bestDistSq = Number.POSITIVE_INFINITY;
      let bestX = targetX;
      let bestY = targetY;

      for (let i = 0; i < localPts.length; i++) {
        projTmp.copy(localPts[i]).applyMatrix4(worldMatrix).project(camera);
        const sx = (projTmp.x * 0.5 + 0.5) * SVG_W;
        const sy = (0.5 - projTmp.y * 0.5) * SVG_H;
        const dx = sx - targetX;
        const dy = sy - targetY;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = sx;
          bestY = sy;
        }
      }
      return [bestX, bestY];
    };

    const syncLiveAnchors = (dt: number, instant = false) => {
      const cb = anchorsCallbackRef.current;
      if (!cb) return;
      sculptureGroup.updateMatrixWorld(true);
      const [ox, oy] = projectNearestAnchor(
        outerSpineLocal,
        outerPivot.matrixWorld,
        OUTER_ELBOW_X,
        OUTER_ELBOW_Y
      );
      const [ix, iy] = projectNearestAnchor(
        innerSpineLocal,
        innerPivot.matrixWorld,
        INNER_ELBOW_X,
        INNER_ELBOW_Y
      );

      if (instant) {
        smoothOuterX = ox;
        smoothOuterY = oy;
        smoothInnerX = ix;
        smoothInnerY = iy;
      } else {
        const a = 1 - Math.exp(-20 * dt);
        smoothOuterX += (ox - smoothOuterX) * a;
        smoothOuterY += (oy - smoothOuterY) * a;
        smoothInnerX += (ix - smoothInnerX) * a;
        smoothInnerY += (iy - smoothInnerY) * a;
      }

      cb(smoothOuterX, smoothOuterY, smoothInnerX, smoothInnerY);
    };

    const updateSize = () => {
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 420;
      const dpr = computeOptimalPixelRatio(
        w,
        h,
        window.devicePixelRatio || 1,
        qualityProfile
      );
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.position.z =
        camera.aspect < 1.0
          ? BLUEPRINT_CAMERA_Z_MOBILE
          : BLUEPRINT_CAMERA_Z_DESKTOP;
      camera.updateProjectionMatrix();
      syncLiveAnchors(0.016, true);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let calmer = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      calmer = e.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    let isVisible = isActiveRef.current;
    let rafId: number | null = null;
    let elapsed = 0;
    let flowAngle = 0;
    let nhicOrbitAngle = INITIAL_NHIC_ORBIT_PHI;
    let nhicSelfSpinAngle = INITIAL_NHIC_SELF_SPIN_PSI;
    let lastNow = performance.now();
    let smoothOuterEmph = 1.0;
    let smoothInnerEmph = 1.0;
    let smoothLightMode = themeRef.current === "light" ? 1.0 : 0.0;
    const TWO_PI = Math.PI * 2;

    const renderFrame = (now: number) => {
      if (!isVisible) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(renderFrame);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const speedScale = calmer ? 0.5 : 1.0;
      elapsed += dt * speedScale;
      // 1:1 Counter-Rotating Dual-Orbit Kinematics matching the Hero 3D sculpture:
      // Outer Ring (ZED) turns clockwise (-Z roll), while Inner Ring (NHIC) orbits 360°
      // counter-clockwise around ZED's ring track + spins gently around its own oval axis.
      flowAngle = (flowAngle + dt * 0.27 * speedScale) % TWO_PI;
      nhicOrbitAngle =
        (((nhicOrbitAngle + dt * 0.64 * speedScale) % TWO_PI) + TWO_PI) % TWO_PI;
      nhicSelfSpinAngle =
        (((nhicSelfSpinAngle + dt * 0.33 * speedScale) % TWO_PI) + TWO_PI) %
        TWO_PI;
      applyInnerOrbitPose(nhicOrbitAngle, nhicSelfSpinAngle);

      outerShared.uTime.value = elapsed;
      innerShared.uTime.value = elapsed;

      const targetLight = themeRef.current === "light" ? 1.0 : 0.0;
      smoothLightMode += (targetLight - smoothLightMode) * (1 - Math.exp(-7.0 * dt));
      outerShared.uLightMode.value = smoothLightMode;
      innerShared.uLightMode.value = smoothLightMode;

      // ZED = Outer Ring (Ø 240 mm, t = 8 mm) | NHIC = Inner Ring (Ø 180 mm, t = 5 mm)
      const focus = focusedRef.current;
      const targetOuter = focus === "zed" ? 1.3 : focus === "nhic" ? 0.56 : 1.0;
      const targetInner = focus === "nhic" ? 1.34 : focus === "zed" ? 0.54 : 1.0;
      const emphAlpha = 1 - Math.exp(-5.5 * dt);
      smoothOuterEmph += (targetOuter - smoothOuterEmph) * emphAlpha;
      smoothInnerEmph += (targetInner - smoothInnerEmph) * emphAlpha;
      outerShared.uEmphasis.value = smoothOuterEmph;
      innerShared.uEmphasis.value = smoothInnerEmph;

      // Apply YXZ order: pure clockwise orbital flow in screen plane (-flowAngle around Z)
      // paired with restrained 3D CAD precession & subtle floating cadence
      sculptureGroup.rotation.order = "YXZ";
      sculptureGroup.rotation.z = -flowAngle;
      sculptureGroup.rotation.y = Math.sin(elapsed * 0.42) * 0.14;
      sculptureGroup.rotation.x = Math.cos(elapsed * 0.34) * 0.08;
      sculptureGroup.position.y = Math.sin(elapsed * 0.55) * 0.035;

      syncLiveAnchors(dt, false);
      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (rafId !== null || document.visibilityState === "hidden") return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const setLoopActive = (active: boolean) => {
      isVisible = active;
      if (active) {
        updateSize();
        syncLiveAnchors(0.016, true);
        renderer.render(scene, camera);
        startLoop();
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    setLoopActiveRef.current = setLoopActive;

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (isVisible) {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    const onContextRestored = () => {
      if (isVisible) {
        updateSize();
        startLoop();
      }
    };
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);

    // Render one clean initial frame immediately so first paint is never blank
    syncLiveAnchors(0.016, true);
    renderer.render(scene, camera);
    if (isVisible) {
      startLoop();
    }

    return () => {
      setLoopActiveRef.current = null;
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      outerGeo.dispose();
      innerGeo.dispose();
      outerBackMat.dispose();
      outerFrontMat.dispose();
      innerBackMat.dispose();
      innerFrontMat.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if context already lost
      }
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglFallback) {
    const isLight = theme === "light";
    const projected = projectSculptureOrthographic("front", 210, 170, 1.05, 72);
    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 420 340"
          className="w-full max-w-[420px] h-auto"
          aria-label="Blueprint wireframe rendering of the intertwined ZED outer ring and NHIC inner ring"
        >
          <defs>
            <filter id="bpFallbackGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={isLight ? "1.2" : "3.2"} result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g
            filter="url(#bpFallbackGlow)"
            className="animate-blueprint-orbit-cw"
            style={{ transformOrigin: "210px 170px" }}
          >
            {projected.segments.map((seg, i) => {
              const hw = seg.apparentWidth * 0.5;
              const isInner = seg.ring === "nhic";
              return (
                <g key={i}>
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={isLight ? "#EEF3F9" : "#051635"}
                    strokeWidth={seg.apparentWidth * 0.85}
                    strokeLinecap="round"
                    strokeOpacity={isLight ? "0.86" : "0.65"}
                  />
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={
                      isLight
                        ? isInner
                          ? "#356EC2"
                          : "#2458A8"
                        : isInner
                          ? "#88C8FF"
                          : "#6FB6FF"
                    }
                    strokeWidth={seg.apparentWidth}
                    strokeLinecap="round"
                    strokeOpacity={isLight ? "0.18" : "0.28"}
                  />
                  <line
                    x1={seg.x1 + seg.nx * hw}
                    y1={seg.y1 + seg.ny * hw}
                    x2={seg.x2 + seg.nx * hw}
                    y2={seg.y2 + seg.ny * hw}
                    stroke={
                      isLight
                        ? isInner
                          ? "#103266"
                          : "#18468B"
                        : isInner
                          ? "#F0F8FF"
                          : "#DFF0FF"
                    }
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  <line
                    x1={seg.x1 - seg.nx * hw}
                    y1={seg.y1 - seg.ny * hw}
                    x2={seg.x2 - seg.nx * hw}
                    y2={seg.y2 - seg.ny * hw}
                    stroke={isLight ? "#3B70BA" : "#8DC6FF"}
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" />;
}
