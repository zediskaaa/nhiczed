"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  createSculptedRingGeometry,
} from "@/lib/sculpture-geometry";

export type BlueprintFocusedRing = "nhic" | "zed" | null;

interface BlueprintRingCanvasProps {
  focusedRing: BlueprintFocusedRing;
}

/** Shared camera constants so SVG callout leader anchors project 1:1 onto the 3D CAD rings. */
export const BLUEPRINT_CAMERA_FOV_DEG = 36;
export const BLUEPRINT_CAMERA_Z_DESKTOP = 10.65;
export const BLUEPRINT_CAMERA_Z_MOBILE = 12.6;
export const BLUEPRINT_CAMERA_Y = 0.04;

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
    // Subtle major meridian division every 4th quad for authentic CAD drafting clarity
    vec2 majorCoord = gridCoord * 0.25;
    vec2 majorDeriv = max(fwidth(majorCoord), vec2(0.0001));
    vec2 majorDist = abs(fract(majorCoord - 0.5) - 0.5) / majorDeriv;
    float majorLine = 1.0 - min(min(majorDist.x, majorDist.y), 1.0);

    // 2. Holographic architectural Fresnel rim luminescence
    float fresnelSoft = pow(max(0.0, 1.0 - ndotv), 1.95);
    float fresnelCrisp = pow(max(0.0, 1.0 - ndotv), 4.1);

    // 3. Directional blueprint studio crests (upper-left & lower-left bright ice-white highlights)
    vec3 L1 = normalize(vec3(-0.62, 0.72, 0.65));
    vec3 L2 = normalize(vec3(-0.52, -0.68, 0.56));
    vec3 L3 = normalize(vec3(0.76, 0.16, 0.52));

    float crest1 = pow(max(0.0, dot(N, normalize(L1 + V))), 12.0);
    float crest2 = pow(max(0.0, dot(N, normalize(L2 + V))), 10.0);
    float crest3 = pow(max(0.0, dot(N, normalize(L3 + V))), 14.0);
    float studioCrest = crest1 * 0.92 + crest2 * 0.58 + crest3 * 0.36;

    // 4. Restrained periodic grazing light sweep across the sculpture (once every ~7.5s)
    float sweepCycle = mod(uTime * 0.135, 1.0);
    float sweepCenter = -2.2 + sweepCycle * 4.8;
    float diagCoord = vWorldPos.x * 0.62 + vWorldPos.y * 0.52;
    float sweepGlow = exp(-pow((diagCoord - sweepCenter) / 0.52, 2.0)) * 0.28;

    // Cohesive architectural blueprint color ramp (deep sapphire body -> cerulean wire -> ice-white rim)
    vec3 deepBlueprint = vec3(0.08, 0.24, 0.52);
    vec3 wireBlue = vec3(0.42, 0.73, 1.0);
    vec3 iceWhite = vec3(0.88, 0.96, 1.0);

    float isFront = step(0.0, uPassSign);

    vec3 backCol =
      deepBlueprint * 0.42 +
      wireBlue * (wireLine * 0.26 + majorLine * 0.14 + fresnelSoft * 0.25);

    vec3 frontCol =
      deepBlueprint * (0.28 + 0.22 * ndotv) +
      wireBlue * (wireLine * 0.46 + majorLine * 0.22 + fresnelSoft * 0.62) +
      iceWhite * (fresnelCrisp * 0.96 + studioCrest * 0.78 + sweepGlow * (0.45 + 0.55 * fresnelSoft));

    vec3 finalCol = mix(backCol, frontCol, isFront) * uEmphasis;

    float backAlpha = (0.14 + wireLine * 0.16 + fresnelSoft * 0.18) * uEmphasis;
    float frontAlpha =
      (0.18 + wireLine * 0.34 + majorLine * 0.14 + fresnelSoft * 0.62 + fresnelCrisp * 0.35 + studioCrest * 0.36) *
      uEmphasis;

    float alpha = clamp(mix(backAlpha, frontAlpha, isFront), 0.0, 0.95);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export function BlueprintRingCanvas({ focusedRing }: BlueprintRingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef<BlueprintFocusedRing>(focusedRing);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    focusedRef.current = focusedRing;
  }, [focusedRing]);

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
      setWebglFallback(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.className = "block w-full h-full";
    canvas.setAttribute(
      "aria-label",
      "3D blueprint wireframe rendering of the intertwined NHIC outer ring (Ø 240 mm, t = 8 mm) and ZED inner ring (Ø 180 mm, t = 5 mm)"
    );
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(BLUEPRINT_CAMERA_FOV_DEG, 1, 0.1, 60);
    camera.position.set(0, BLUEPRINT_CAMERA_Y, BLUEPRINT_CAMERA_Z_DESKTOP);
    camera.lookAt(0, 0, 0);

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Exact shared Option IV CAD geometries — 1:1 twin of the Hero 3D PBR sculpture!
    const outerGeo = createSculptedRingGeometry(OUTER_RING_SPEC, {
      curveSegments: 160,
      profileSegments: 28,
      uRepeat: 1,
    });
    const innerGeo = createSculptedRingGeometry(INNER_RING_SPEC, {
      curveSegments: 144,
      profileSegments: 24,
      uRepeat: 1,
    });

    const outerShared = {
      uTime: { value: 0 },
      uEmphasis: { value: 1.0 },
      uGridCount: { value: new THREE.Vector2(72, 14) },
    };
    const innerShared = {
      uTime: { value: 0 },
      uEmphasis: { value: 1.0 },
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

    // Exact CAD equilibrium poses from OUTER_RING_SPEC & INNER_RING_SPEC (true Hopf link, zero penetration!)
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
    innerPivot.rotation.set(
      INNER_RING_SPEC.equilibrium.rotationRad[0],
      INNER_RING_SPEC.equilibrium.rotationRad[1],
      INNER_RING_SPEC.equilibrium.rotationRad[2],
      "XYZ"
    );
    innerPivot.position.set(
      INNER_RING_SPEC.equilibrium.position[0],
      INNER_RING_SPEC.equilibrium.position[1],
      INNER_RING_SPEC.equilibrium.position[2]
    );
    const innerBackMesh = new THREE.Mesh(innerGeo, innerBackMat);
    const innerFrontMesh = new THREE.Mesh(innerGeo, innerFrontMat);
    innerBackMesh.renderOrder = 2;
    innerFrontMesh.renderOrder = 4;
    innerPivot.add(innerBackMesh, innerFrontMesh);

    sculptureGroup.add(outerPivot, innerPivot);

    const updateSize = () => {
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 420;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.position.z =
        camera.aspect < 1.0
          ? BLUEPRINT_CAMERA_Z_MOBILE
          : BLUEPRINT_CAMERA_Z_DESKTOP;
      camera.updateProjectionMatrix();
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

    let isVisible = false;
    let rafId: number | null = null;
    let elapsed = 0;
    let lastNow = performance.now();
    let smoothOuterEmph = 1.0;
    let smoothInnerEmph = 1.0;

    const renderFrame = (now: number) => {
      if (!isVisible) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(renderFrame);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const speedScale = calmer ? 0.25 : 1.0;
      elapsed += dt * speedScale;

      outerShared.uTime.value = elapsed;
      innerShared.uTime.value = elapsed;

      const focus = focusedRef.current;
      const targetOuter = focus === "nhic" ? 1.28 : focus === "zed" ? 0.58 : 1.0;
      const targetInner = focus === "zed" ? 1.34 : focus === "nhic" ? 0.54 : 1.0;
      const emphAlpha = 1 - Math.exp(-5.5 * dt);
      smoothOuterEmph += (targetOuter - smoothOuterEmph) * emphAlpha;
      smoothInnerEmph += (targetInner - smoothInnerEmph) * emphAlpha;
      outerShared.uEmphasis.value = smoothOuterEmph;
      innerShared.uEmphasis.value = smoothInnerEmph;

      // Ultra-restrained architectural sculptural breathing (preserves exact CAD framing & callout alignment)
      sculptureGroup.rotation.y = Math.sin(elapsed * 0.42) * 0.065;
      sculptureGroup.rotation.x = Math.cos(elapsed * 0.34) * 0.035;
      sculptureGroup.position.y = Math.sin(elapsed * 0.55) * 0.035;

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (rafId !== null || document.visibilityState === "hidden") return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) {
          startLoop();
        } else if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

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

    // Render one clean initial frame immediately so first paint is never blank
    renderer.render(scene, camera);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      outerGeo.dispose();
      innerGeo.dispose();
      outerBackMat.dispose();
      outerFrontMat.dispose();
      innerBackMat.dispose();
      innerFrontMat.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglFallback) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 420 340"
          className="w-full max-w-[420px] h-auto"
          aria-label="Blueprint wireframe rendering of the intertwined NHIC outer ring and ZED inner ring"
        >
          <defs>
            <filter id="bpFallbackGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <ellipse
            cx="206"
            cy="166"
            rx="132"
            ry="104"
            transform="rotate(-10 206 166)"
            fill="none"
            stroke="#9FD2FF"
            strokeWidth="16"
            strokeOpacity="0.22"
            filter="url(#bpFallbackGlow)"
          />
          <ellipse
            cx="206"
            cy="166"
            rx="132"
            ry="104"
            transform="rotate(-10 206 166)"
            fill="none"
            stroke="#D9EEFF"
            strokeWidth="1.6"
          />
          <ellipse
            cx="248"
            cy="196"
            rx="94"
            ry="62"
            transform="rotate(38 248 196)"
            fill="none"
            stroke="#9FD2FF"
            strokeWidth="10"
            strokeOpacity="0.22"
            filter="url(#bpFallbackGlow)"
          />
          <ellipse
            cx="248"
            cy="196"
            rx="94"
            ry="62"
            transform="rotate(38 248 196)"
            fill="none"
            stroke="#E5F4FF"
            strokeWidth="1.4"
          />
        </svg>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" />;
}
