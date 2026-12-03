"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SculptureCanvas2DFallback } from "@/components/three/SculptureCanvas2DFallback";
import type {
  RingGlowCommand,
  SculptureSequenceCommand,
} from "@/components/three/IntertwinedRingsScene";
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
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";
import { cinematicAudio } from "@/lib/cinematic-audio";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  SCULPTURE_CAD_SPEC,
  createSculptedRingGeometry,
  createSovereignHaloGeometry,
} from "@/lib/sculpture-geometry";
import {
  InterlockedSculpturePhysics,
  type SculptureInteractionState,
} from "@/lib/sculpture-physics";
import { computeResponsiveHeroCameraZ } from "@/lib/webgl-compat";
import type { CountdownMode } from "@/lib/timepiece-engine";

export interface SculptureWebGL1FallbackProps {
  mode: CountdownMode;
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

const RING_VERT_SRC = /* glsl */ `
  precision highp float;
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aUv;

  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform mat3 uNormalMat;
  uniform float uMorphIntensity;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec2 vUv;

  void main() {
    vec3 pos = aPosition;
    if (uMorphIntensity > 0.001) {
      float phase = atan(pos.y, pos.x);
      float sweep = sin(phase * 3.0 - uTime * 2.8) * cos(pos.z * 2.2 + uTime * 1.9);
      pos += aNormal * (sweep * 0.014 * uMorphIntensity);
    }
    vec4 wp = uModel * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(uNormalMat * aNormal);
    vLocalPos = pos;
    vUv = aUv;
    gl_Position = uViewProj * wp;
  }
`;

// Full Cook-Torrance GGX PBR Metallic Shader + Analytic 7-Panel Studio Softbox IBL
// Pure GLSL ES 1.00 — zero WebGL2 or HalfFloat texture requirements, zero Metal NaN traps.
const RING_FRAG_SRC = /* glsl */ `
  precision highp float;

  uniform vec3 uCamPos;
  uniform float uIsLightTheme;
  uniform float uExposure;
  uniform float uTime;

  uniform vec3 uPrevColor;
  uniform vec3 uNextColor;
  uniform vec3 uEdgeColor;
  uniform vec3 uImpactColor;
  uniform vec3 uHighlightColor;
  uniform float uPrevRoughness;
  uniform float uNextRoughness;
  uniform float uPrevMetalness;
  uniform float uNextMetalness;
  uniform float uClearcoat;
  uniform float uEnvIntensity;
  uniform float uInlayEnabled;
  uniform vec3 uInlayColor;
  uniform float uInlayWidth;

  uniform float uWaveProgress;
  uniform float uAwakening;
  uniform float uAccumulation;
  uniform float uImpactPulse;
  uniform float uRevealSweep;
  uniform float uHighlightGlow;
  uniform float uHighlightSweep;
  uniform vec2 uPointerLight;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec2 vUv;

  float safePow(float base, float expVal) {
    return base > 0.0001 ? pow(base, expVal) : 0.0;
  }

  float quinticStep(float e0, float e1, float x) {
    float t = clamp((x - e0) / max(0.0001, e1 - e0), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  // Analytic studio softbox lobe matching the exact 3D softbox rig in webgl-compat.ts
  vec3 softboxPanel(vec3 reflDir, vec3 panelDir, vec3 col, float tightness, float rough) {
    float d = max(0.0, dot(reflDir, normalize(panelDir)));
    float expPower = mix(tightness, max(1.4, tightness * 0.14), rough);
    return col * safePow(d, expPower);
  }

  vec3 evalStudioIBL(vec3 dir, float rough, float isLight) {
    vec3 r = normalize(dir);
    float upGrad = r.y * 0.5 + 0.5;

    if (isLight > 0.5) {
      // Sunlit Museum Alabaster Studio + dark architectural contrast cards for sculptural metallic depth
      vec3 env = mix(vec3(0.46, 0.45, 0.44), vec3(0.76, 0.75, 0.73), upGrad);
      env += softboxPanel(r, vec3(-0.34, 0.80, 0.50), vec3(2.35, 2.31, 2.24), 12.0, rough);
      env += softboxPanel(r, vec3(0.86, 0.22, 0.44), vec3(1.75, 1.70, 1.63), 10.0, rough);
      env += softboxPanel(r, vec3(-0.88, -0.14, 0.38), vec3(1.10, 1.14, 1.20), 8.0, rough);
      env += softboxPanel(r, vec3(0.0, 0.55, -0.82), vec3(1.45, 1.43, 1.39), 11.0, rough);
      env += softboxPanel(r, vec3(0.0, -0.92, 0.28), vec3(0.75, 0.72, 0.68), 5.0, rough);

      // Architectural black contrast cards (essential in real luxury jewelry photography on light backdrops)
      float flag1 = safePow(max(0.0, dot(r, normalize(vec3(-0.62, 0.22, 0.75)))), mix(14.0, 2.5, rough));
      float flag2 = safePow(max(0.0, dot(r, normalize(vec3(0.60, -0.34, 0.72)))), mix(14.0, 2.5, rough));
      env *= 1.0 - clamp((flag1 + flag2) * 0.68, 0.0, 0.74);
      return env;
    }

    // Dark Obsidian Gallery Multi-Panel Studio Softboxes
    vec3 env = mix(vec3(0.035, 0.042, 0.052), vec3(0.11, 0.13, 0.16), upGrad);
    env += softboxPanel(r, vec3(-0.36, 0.78, 0.52), vec3(2.45, 2.48, 2.52), 14.0, rough);
    env += softboxPanel(r, vec3(0.86, 0.18, 0.46), vec3(1.85, 1.92, 2.00), 11.0, rough);
    env += softboxPanel(r, vec3(-0.88, -0.16, 0.36), vec3(0.95, 1.04, 1.12), 9.0, rough);
    env += softboxPanel(r, vec3(0.0, 0.56, -0.82), vec3(1.45, 1.52, 1.60), 12.0, rough);
    env += softboxPanel(r, vec3(0.0, -0.90, 0.25), vec3(0.28, 0.33, 0.38), 5.0, rough);
    return env;
  }

  // Cook-Torrance GGX Microfacet Direct Light
  vec3 evalDirectGGX(
    vec3 N, vec3 V, vec3 L, vec3 lightCol,
    vec3 albedo, float rough, float metal, vec3 F0
  ) {
    vec3 H = normalize(V + L);
    float NdotL = max(dot(N, L), 0.0);
    if (NdotL <= 0.0001) return vec3(0.0);
    float NdotV = max(dot(N, V), 0.001);
    float NdotH = max(dot(N, H), 0.0);
    float HdotV = max(dot(H, V), 0.0);

    float a = max(0.045, rough * rough);
    float a2 = a * a;
    float denom = (NdotH * NdotH * (a2 - 1.0) + 1.0);
    float D = a2 / max(0.0001, 3.14159265 * denom * denom);

    float k = ((rough + 1.0) * (rough + 1.0)) * 0.125;
    float gV = NdotV / (NdotV * (1.0 - k) + k);
    float gL = NdotL / (NdotL * (1.0 - k) + k);
    float G = gV * gL;

    vec3 F = F0 + (1.0 - F0) * safePow(1.0 - HdotV, 5.0);
    vec3 spec = (D * G * F) / max(0.001, 4.0 * NdotV * NdotL);
    vec3 kD = (vec3(1.0) - F) * (1.0 - metal);
    return (kD * albedo / 3.14159265 + spec) * lightCol * NdotL;
  }

  vec3 acesToneMap(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    float NdotV = clamp(abs(dot(N, V)), 0.001, 1.0);

    // Continuous 3D spatial evolution wavefront (zero blocks, zero seams)
    float flow = dot(sin(vWorldPos * 1.45), cos(vWorldPos.yzx * 1.45)) * 0.14;
    float field = clamp(1.0 - (vWorldPos.y + 3.1) / 6.2 + flow, 0.0, 1.0);
    float feather = 0.18;
    float sweepPos = uWaveProgress * (1.0 + feather * 2.4) - feather * 1.2;
    float evoMask = uWaveProgress >= 0.999
      ? 1.0
      : (uWaveProgress <= 0.001 ? 0.0 : 1.0 - quinticStep(sweepPos - feather, sweepPos + feather, field));
    float crestDist = (field - sweepPos) / (feather * 0.65);
    float endFade = smoothstep(0.0, 0.08, uWaveProgress) * smoothstep(1.0, 0.9, uWaveProgress);
    float evoCrest = exp(-(crestDist * crestDist)) * endFade;

    // Anisotropic brushed metal micro-grain
    float profAngle = vUv.y * 6.2831853;
    float loopAng = atan(vLocalPos.y, vLocalPos.x);
    float grain = sin(profAngle * 34.0 + sin(loopAng * 4.0) * 1.6) * 0.5 + 0.5;
    float brushedAlbedo = 0.95 + grain * 0.09;
    float brushedRoughDelta = (grain - 0.5) * 0.04;

    // Subtle normal micro-perturbation for crisp brushed metallic specular streaks
    vec3 tangentApprox = normalize(vec3(-sin(loopAng), cos(loopAng), 0.15));
    N = normalize(N + tangentApprox * ((grain - 0.5) * 0.045));

    vec3 baseCol = mix(uPrevColor, uNextColor, evoMask) * brushedAlbedo;

    // Recessed center metallic inlay channel
    float profRidge = 1.0 - abs(sin(profAngle));
    float inlayMask = quinticStep(1.0 - uInlayWidth * 1.25, 1.0 - uInlayWidth * 0.4, profRidge);
    float inlayBlend = uInlayEnabled * inlayMask;
    baseCol = mix(baseCol, uInlayColor, inlayBlend * 0.72);

    float rough = clamp(mix(uPrevRoughness, uNextRoughness, evoMask) + brushedRoughDelta, 0.05, 0.92);
    rough = mix(rough, 0.06, evoCrest * 0.55);
    float metal = clamp(mix(uPrevMetalness, uNextMetalness, evoMask), 0.0, 1.0);

    vec3 F0 = mix(vec3(0.04), baseCol, metal);

    // 1. Studio Image-Based Lighting (Specular Reflection + Diffuse Irradiance)
    vec3 R = reflect(-V, N);
    vec3 envSpec = evalStudioIBL(R, rough, uIsLightTheme);
    vec3 envDiff = evalStudioIBL(N, 0.92, uIsLightTheme);

    vec3 F_ibl = F0 + (max(vec3(1.0 - rough), F0) - F0) * safePow(1.0 - NdotV, 5.0);
    vec3 kD_ibl = (vec3(1.0) - F_ibl) * (1.0 - metal);
    vec3 ibl = (kD_ibl * envDiff * baseCol * 0.55 + envSpec * F_ibl) * uEnvIntensity;

    // 2. Clearcoat Secondary Lobe (high-gloss luxury lacquer sheen)
    vec3 coatSpec = evalStudioIBL(R, 0.06, uIsLightTheme) * (0.04 + 0.96 * safePow(1.0 - NdotV, 5.0)) * uClearcoat * 0.52;

    // 3. Direct Studio Key, Rim, & Cursor-Responsive Specular Lights
    vec3 keyDir = normalize(vec3(-3.8 + uPointerLight.x * 0.35, 5.8 + uPointerLight.y * 0.25, 6.4));
    vec3 rimDir = normalize(vec3(5.4, -2.2, 3.8));
    vec3 ptrDir = normalize(vec3(uPointerLight.x, uPointerLight.y + 0.5, 4.6) - vWorldPos);

    vec3 direct =
      evalDirectGGX(N, V, keyDir, vec3(1.85, 1.83, 1.80), baseCol, rough, metal, F0) +
      evalDirectGGX(N, V, rimDir, vec3(1.22, 1.25, 1.30), baseCol, rough, metal, F0) +
      evalDirectGGX(N, V, ptrDir, vec3(0.75, 0.76, 0.78), baseCol, rough, metal, F0);

    // 4. Emissive Evolution & Personal ZED / NHIC Touch Glow
    vec3 emissive = vec3(0.0);
    float colorUnveil = smoothstep(0.32, 0.70, uWaveProgress);
    vec3 neutralSilver = vec3(0.84, 0.87, 0.91);
    vec3 buildupCol = mix(neutralSilver, uEdgeColor, colorUnveil);
    vec3 impactCol = mix(vec3(0.92, 0.94, 0.97), uImpactColor, colorUnveil);

    if (uAwakening > 0.001) {
      float underglow = 0.5 + 0.5 * sin(loopAng * 2.0 - uTime * 2.4);
      emissive += buildupCol * (uAwakening * underglow * 0.11);
    }
    if (uAccumulation > 0.001) {
      float smoothRidge = safePow(max(0.0, 1.0 - abs(sin(profAngle))), 2.2);
      float travel = 0.5 + 0.5 * sin(loopAng * 3.0 - uTime * 5.0);
      emissive += buildupCol * (uAccumulation * (0.28 + smoothRidge * 0.72) * travel * 0.24);
    }
    if (uImpactPulse > 0.001) {
      emissive += impactCol * (uImpactPulse * 0.26);
    }
    if (evoCrest > 0.002) {
      emissive += buildupCol * (evoCrest * 0.24);
    }
    if (uRevealSweep > -0.95 && uRevealSweep < 1.55) {
      float proj = (vWorldPos.x * 0.14 + vWorldPos.y * 0.14) + 0.5;
      float sweepDist = (proj - uRevealSweep) / 0.14;
      emissive += impactCol * (exp(-(sweepDist * sweepDist)) * 0.24);
    }
    if (uHighlightGlow > 0.001) {
      float hlFresnel = safePow(1.0 - NdotV, 2.15);
      float angDiff = atan(sin(loopAng - uHighlightSweep), cos(loopAng - uHighlightSweep));
      float gDist = angDiff / 0.72;
      float glint = exp(-(gDist * gDist));
      vec3 hlTint = mix(uNextColor, uHighlightColor, 0.74);
      emissive += hlTint * ((0.08 + hlFresnel * 0.36 + glint * (0.15 + hlFresnel * 0.24)) * uHighlightGlow);
    }

    vec3 linearCol = (ibl + coatSpec + direct + emissive) * uExposure;
    vec3 mapped = acesToneMap(linearCol);
    vec3 srgb = pow(max(mapped, vec3(0.0001)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(srgb, 1.0);
  }
`;

// Real-time projected 2-ring studio floor shadow shader (pure WebGL 1, zero FBOs needed!)
const SHADOW_VERT_SRC = /* glsl */ `
  precision highp float;
  attribute vec3 aPosition;

  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform float uFloorY;
  uniform float uExpand;
  uniform vec2 uLightShear;

  varying float vHeight;

  void main() {
    vec4 wp = uModel * vec4(aPosition, 1.0);
    float h = max(0.0, wp.y - uFloorY);
    vHeight = h;

    // Project every actual 3D ring vertex onto the studio floor plane with studio skylight shear
    vec3 projected = vec3(
      wp.x + h * uLightShear.x,
      uFloorY,
      wp.z + h * uLightShear.y
    );

    // Subtle penumbra expansion around ring center proportional to height & pass scale
    vec2 fromCenter = projected.xz;
    float len = length(fromCenter);
    if (len > 0.001) {
      projected.xz += (fromCenter / len) * (uExpand * (0.04 + h * 0.045));
    }

    gl_Position = uViewProj * vec4(projected, 1.0);
  }
`;

const SHADOW_FRAG_SRC = /* glsl */ `
  precision highp float;
  uniform vec3 uShadowColor;
  uniform float uShadowAlpha;
  varying float vHeight;

  void main() {
    float hFactor = clamp(1.0 - vHeight / 5.4, 0.0, 1.0);
    float nearBoost = clamp(1.0 - vHeight / 2.2, 0.0, 1.0);
    float alpha = (hFactor * 0.45 + nearBoost * nearBoost * 0.55) * uShadowAlpha;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uShadowColor, alpha);
  }
`;

interface GLMeshBuffers {
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  uvBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  indexCount: number;
}

function compileGLProgram(
  gl: WebGLRenderingContext,
  vertSrc: string,
  fragSrc: string
): WebGLProgram | null {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  gl.shaderSource(vs, vertSrc);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function uploadThreeGeometryToGL1(
  gl: WebGLRenderingContext,
  geo: THREE.BufferGeometry
): GLMeshBuffers | null {
  const posAttr = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
  const normAttr = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const uvAttr = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
  const idxAttr = geo.getIndex();
  if (!posAttr || !normAttr || !uvAttr || !idxAttr) return null;

  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const uvBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  if (!posBuf || !normBuf || !uvBuf || !idxBuf) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, posAttr.array as Float32Array, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, normAttr.array as Float32Array, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, uvAttr.array as Float32Array, gl.STATIC_DRAW);

  // WebGL 1 core supports UNSIGNED_SHORT indices (our 144×24 rings are ~3,700 verts << 65,535!)
  const idxData =
    idxAttr.array instanceof Uint16Array
      ? idxAttr.array
      : new Uint16Array(idxAttr.array);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxData, gl.STATIC_DRAW);

  return {
    posBuf,
    normBuf,
    uvBuf,
    idxBuf,
    indexCount: idxData.length,
  };
}

/**
 * Hardware-Accelerated WebGL 1 Cook-Torrance PBR 3D Metallic Sculpture Renderer
 * ----------------------------------------------------------------------------
 * Activates seamlessly on Apple iPads / iPadOS < 15 / WebGL1-only browsers where
 * Three.js 0.187 (WebGL2-only) cannot initialize. Runs directly on the Apple GPU
 * at 60fps with true 3D sculpted meshes, hardware Z-buffer interlocking, analytic
 * 7-panel studio softbox PBR reflections, ACES Filmic tone mapping, live 2-ring
 * floor shadows, and full Celebrate/Guess/Touch interactivity.
 *
 * Automatically hands off to the seamless-quad Canvas2D fallback ONLY if WebGL 1
 * is also completely blocked by the browser.
 */
export function SculptureWebGL1Fallback({
  mode,
  theme = "dark",
  activeEdition,
  sequenceCommand = null,
  ringGlowCommand = null,
  isCelebratingModalOpen,
  onEntranceHudReady,
  onEntranceComplete,
  onRevealReady,
  onSequenceComplete,
}: SculptureWebGL1FallbackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const [webgl1Failed, setWebgl1Failed] = useState(false);
  const [cursorMode, setCursorMode] = useState<"grab" | "grabbing">("grab");

  const propsRef = useRef({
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
    propsRef.current = {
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
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctxAttrs: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    };
    const gl =
      (canvas.getContext("webgl", ctxAttrs) as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl", ctxAttrs) as WebGLRenderingContext | null) ||
      (canvas.getContext("webgl", { alpha: true, antialias: false, depth: true, stencil: false }) as WebGLRenderingContext | null);

    if (!gl || gl.isContextLost()) {
      setWebgl1Failed(true);
      return;
    }

    const ringProg = compileGLProgram(gl, RING_VERT_SRC, RING_FRAG_SRC);
    const shadowProg = compileGLProgram(gl, SHADOW_VERT_SRC, SHADOW_FRAG_SRC);
    if (!ringProg || !shadowProg) {
      if (ringProg) gl.deleteProgram(ringProg);
      if (shadowProg) gl.deleteProgram(shadowProg);
      setWebgl1Failed(true);
      return;
    }

    // Build exact Option IV CAD sculpted meshes (vertex count strictly < 65,535 for WebGL 1 UNSIGNED_SHORT)
    const outerGeo = createSculptedRingGeometry(OUTER_RING_SPEC, {
      curveSegments: 160,
      profileSegments: 26,
      uRepeat: 6,
    });
    const innerGeo = createSculptedRingGeometry(INNER_RING_SPEC, {
      curveSegments: 144,
      profileSegments: 24,
      uRepeat: 6,
    });
    const haloGeo = createSovereignHaloGeometry(120, 20);

    const outerBuf = uploadThreeGeometryToGL1(gl, outerGeo);
    const innerBuf = uploadThreeGeometryToGL1(gl, innerGeo);
    const haloBuf = uploadThreeGeometryToGL1(gl, haloGeo);
    outerGeo.dispose();
    innerGeo.dispose();
    haloGeo.dispose();

    if (!outerBuf || !innerBuf || !haloBuf) {
      gl.deleteProgram(ringProg);
      gl.deleteProgram(shadowProg);
      setWebgl1Failed(true);
      return;
    }

    // Cache attribute & uniform locations
    const rLoc = {
      aPosition: gl.getAttribLocation(ringProg, "aPosition"),
      aNormal: gl.getAttribLocation(ringProg, "aNormal"),
      aUv: gl.getAttribLocation(ringProg, "aUv"),
      uModel: gl.getUniformLocation(ringProg, "uModel"),
      uViewProj: gl.getUniformLocation(ringProg, "uViewProj"),
      uNormalMat: gl.getUniformLocation(ringProg, "uNormalMat"),
      uMorphIntensity: gl.getUniformLocation(ringProg, "uMorphIntensity"),
      uTime: gl.getUniformLocation(ringProg, "uTime"),
      uCamPos: gl.getUniformLocation(ringProg, "uCamPos"),
      uIsLightTheme: gl.getUniformLocation(ringProg, "uIsLightTheme"),
      uExposure: gl.getUniformLocation(ringProg, "uExposure"),
      uPrevColor: gl.getUniformLocation(ringProg, "uPrevColor"),
      uNextColor: gl.getUniformLocation(ringProg, "uNextColor"),
      uEdgeColor: gl.getUniformLocation(ringProg, "uEdgeColor"),
      uImpactColor: gl.getUniformLocation(ringProg, "uImpactColor"),
      uHighlightColor: gl.getUniformLocation(ringProg, "uHighlightColor"),
      uPrevRoughness: gl.getUniformLocation(ringProg, "uPrevRoughness"),
      uNextRoughness: gl.getUniformLocation(ringProg, "uNextRoughness"),
      uPrevMetalness: gl.getUniformLocation(ringProg, "uPrevMetalness"),
      uNextMetalness: gl.getUniformLocation(ringProg, "uNextMetalness"),
      uClearcoat: gl.getUniformLocation(ringProg, "uClearcoat"),
      uEnvIntensity: gl.getUniformLocation(ringProg, "uEnvIntensity"),
      uInlayEnabled: gl.getUniformLocation(ringProg, "uInlayEnabled"),
      uInlayColor: gl.getUniformLocation(ringProg, "uInlayColor"),
      uInlayWidth: gl.getUniformLocation(ringProg, "uInlayWidth"),
      uWaveProgress: gl.getUniformLocation(ringProg, "uWaveProgress"),
      uAwakening: gl.getUniformLocation(ringProg, "uAwakening"),
      uAccumulation: gl.getUniformLocation(ringProg, "uAccumulation"),
      uImpactPulse: gl.getUniformLocation(ringProg, "uImpactPulse"),
      uRevealSweep: gl.getUniformLocation(ringProg, "uRevealSweep"),
      uHighlightGlow: gl.getUniformLocation(ringProg, "uHighlightGlow"),
      uHighlightSweep: gl.getUniformLocation(ringProg, "uHighlightSweep"),
      uPointerLight: gl.getUniformLocation(ringProg, "uPointerLight"),
    };

    const sLoc = {
      aPosition: gl.getAttribLocation(shadowProg, "aPosition"),
      uModel: gl.getUniformLocation(shadowProg, "uModel"),
      uViewProj: gl.getUniformLocation(shadowProg, "uViewProj"),
      uFloorY: gl.getUniformLocation(shadowProg, "uFloorY"),
      uExpand: gl.getUniformLocation(shadowProg, "uExpand"),
      uLightShear: gl.getUniformLocation(shadowProg, "uLightShear"),
      uShadowColor: gl.getUniformLocation(shadowProg, "uShadowColor"),
      uShadowAlpha: gl.getUniformLocation(shadowProg, "uShadowAlpha"),
    };

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    let baseCameraZ = 7.55;
    let smoothCamZ = baseCameraZ;

    const updateSize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || window.visualViewport?.height || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      camera.aspect = w / Math.max(1, h);
      baseCameraZ = computeResponsiveHeroCameraZ(camera.aspect, h, 45);
      camera.updateProjectionMatrix();
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
    window.visualViewport?.addEventListener("resize", updateSize);
    window.addEventListener("orientationchange", updateSize);

    const physics = new InterlockedSculpturePhysics(SCULPTURE_CAD_SPEC);
    let interactionState: SculptureInteractionState = "entrance";
    let activePointerId: number | null = null;
    let lastDragX = 0;
    let lastDragY = 0;
    let lastDragTs = performance.now();
    const pointerNdc = { x: 0, y: 0 };
    const pointerLightPos = { x: 0, y: 0 };

    const isLocked = () =>
      interactionState === "entrance" ||
      interactionState === "replay-rewind" ||
      interactionState === "evolving";

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      cinematicAudio.unlock();
      if (isLocked() || propsRef.current.isCelebratingModalOpen) return;
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      lastDragTs = performance.now();
      physics.beginGrab();
      interactionState = "grabbed";
      setCursorMode("grabbing");
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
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
      const dtSec = Math.max(0.004, Math.min(0.05, (now - lastDragTs) / 1000));
      lastDragTs = now;
      const dx = THREE.MathUtils.clamp(e.clientX - lastDragX, -88, 88);
      const dy = THREE.MathUtils.clamp(e.clientY - lastDragY, -88, 88);
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      interactionState = "dragging";
      physics.applyDragDelta(dx, dy, dtSec);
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

    const onActiveTouchMove = (e: TouchEvent) => {
      if (activePointerId !== null && e.cancelable) e.preventDefault();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("touchmove", onActiveTouchMove, { passive: false });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);

    // Entrance & Evolution Timeline State
    let isEntranceActive = true;
    let entranceElapsed = 0;
    let entranceHudFired = false;
    const opening = evaluateEntranceFrame(0, false);
    physics.snapToInitialPose(
      opening.groupYaw,
      opening.groupPitch,
      opening.ringSpreadZ,
      opening.ringTiltDelta
    );
    smoothCamZ = baseCameraZ + opening.cameraDollyZ;

    let appliedCmdId = -1;
    let isTimelineActive = false;
    let timelineElapsed = 0;
    let rewindDur = 0;
    let forwardDur: number = EVOLUTION_TIMING_CONSTANTS.STANDARD_FORWARD_SEC;
    let playbackRate = 1.0;
    let forwardStyle: EvolutionStyleId = propsRef.current.activeEdition.evolutionStyle;
    let fromEd: SculptureEdition = propsRef.current.activeEdition;
    let toEd: SculptureEdition = propsRef.current.activeEdition;
    let activeCmdKind: SculptureSequenceCommand["kind"] | null = null;
    let openModalOnReveal = false;
    let revealFired = false;

    let appliedGlowId = -1;
    let zedGlowElapsed = -1;
    let nhicGlowElapsed = -1;
    let ambientPhase = 0;
    let currentScale = opening.sculptureScale;
    let smoothCinYaw = opening.groupYaw;
    let smoothCinPitch = opening.groupPitch;
    let smoothCinSpread = opening.ringSpreadZ;
    let smoothCinTilt = opening.ringTiltDelta;
    let smoothCamDolly = opening.cameraDollyZ;

    // Reusable Three.js math scratch
    const groupMat = new THREE.Matrix4();
    const ringMat = new THREE.Matrix4();
    const modelMatA = new THREE.Matrix4();
    const modelMatB = new THREE.Matrix4();
    const modelMatHalo = new THREE.Matrix4();
    const viewProjMat = new THREE.Matrix4();
    const normalMat = new THREE.Matrix3();
    const scaleVec = new THREE.Vector3(1, 1, 1);
    const unitVec = new THREE.Vector3(1, 1, 1);
    const haloQuat = new THREE.Quaternion();
    const haloEuler = new THREE.Euler();
    const zeroPos = new THREE.Vector3(0, 0, 0);
    const cPrev = new THREE.Color();
    const cNext = new THREE.Color();
    const cEdge = new THREE.Color();
    const cImp = new THREE.Color();
    const cHl = new THREE.Color();
    const cInlay = new THREE.Color();

    const updateGlowBackdrop = (hex: string, alpha: number, isLight: boolean) => {
      if (!glowLayerRef.current) return;
      const a = Math.round(Math.min(1, Math.max(0, isLight ? alpha * 0.4 : alpha)) * 255)
        .toString(16)
        .padStart(2, "0");
      glowLayerRef.current.style.background = isLight
        ? `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${a} 0%, rgba(243, 241, 236, 0.22) 54%, rgba(243, 241, 236, 0) 84%)`
        : `radial-gradient(ellipse 56% 52% at 50% 50%, ${hex}${a} 0%, rgba(20, 24, 28, 0.36) 52%, rgba(8, 10, 12, 0) 84%)`;
    };

    let lastTs = performance.now();
    let rafId: number | null = null;

    const drawMesh = (
      buf: GLMeshBuffers,
      modelMat: THREE.Matrix4,
      prevMat: SculptureEdition["primaryMaterial"],
      nextMat: SculptureEdition["primaryMaterial"],
      edgeHex: string,
      impHex: string,
      waveProg: number,
      awakening: number,
      accumulation: number,
      impactPulse: number,
      morphInt: number,
      revealSweep: number,
      hlGlow: number,
      hlSweep: number,
      envScale: number,
      shaderTime: number,
      isLight: boolean,
      exposure: number
    ) => {
      normalMat.getNormalMatrix(modelMat);
      gl.uniformMatrix4fv(rLoc.uModel, false, modelMat.elements);
      gl.uniformMatrix4fv(rLoc.uViewProj, false, viewProjMat.elements);
      gl.uniformMatrix3fv(rLoc.uNormalMat, false, normalMat.elements);
      gl.uniform1f(rLoc.uMorphIntensity, morphInt);
      gl.uniform1f(rLoc.uTime, shaderTime);
      gl.uniform3f(rLoc.uCamPos, camera.position.x, camera.position.y, camera.position.z);
      gl.uniform1f(rLoc.uIsLightTheme, isLight ? 1.0 : 0.0);
      gl.uniform1f(rLoc.uExposure, exposure);

      cPrev.set(prevMat.color);
      cNext.set(nextMat.color);
      cEdge.set(edgeHex);
      cImp.set(impHex);
      cHl.set(nextMat.attenuationOrSheenColor);
      cInlay.set(nextMat.inlay.color);

      gl.uniform3f(rLoc.uPrevColor, cPrev.r, cPrev.g, cPrev.b);
      gl.uniform3f(rLoc.uNextColor, cNext.r, cNext.g, cNext.b);
      gl.uniform3f(rLoc.uEdgeColor, cEdge.r, cEdge.g, cEdge.b);
      gl.uniform3f(rLoc.uImpactColor, cImp.r, cImp.g, cImp.b);
      gl.uniform3f(rLoc.uHighlightColor, cHl.r, cHl.g, cHl.b);
      gl.uniform1f(rLoc.uPrevRoughness, prevMat.roughness);
      gl.uniform1f(rLoc.uNextRoughness, nextMat.roughness);
      gl.uniform1f(rLoc.uPrevMetalness, prevMat.metalness);
      gl.uniform1f(rLoc.uNextMetalness, nextMat.metalness);
      gl.uniform1f(rLoc.uClearcoat, nextMat.clearcoat);
      gl.uniform1f(rLoc.uEnvIntensity, nextMat.envMapIntensity * envScale);
      gl.uniform1f(rLoc.uInlayEnabled, nextMat.inlay.enabled ? 1.0 : 0.0);
      gl.uniform3f(rLoc.uInlayColor, cInlay.r, cInlay.g, cInlay.b);
      gl.uniform1f(rLoc.uInlayWidth, nextMat.inlay.width);

      gl.uniform1f(rLoc.uWaveProgress, waveProg);
      gl.uniform1f(rLoc.uAwakening, awakening);
      gl.uniform1f(rLoc.uAccumulation, accumulation);
      gl.uniform1f(rLoc.uImpactPulse, impactPulse);
      gl.uniform1f(rLoc.uRevealSweep, revealSweep);
      gl.uniform1f(rLoc.uHighlightGlow, hlGlow);
      gl.uniform1f(rLoc.uHighlightSweep, hlSweep);
      gl.uniform2f(rLoc.uPointerLight, pointerLightPos.x, pointerLightPos.y);

      gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
      gl.enableVertexAttribArray(rLoc.aPosition);
      gl.vertexAttribPointer(rLoc.aPosition, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, buf.normBuf);
      gl.enableVertexAttribArray(rLoc.aNormal);
      gl.vertexAttribPointer(rLoc.aNormal, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, buf.uvBuf);
      gl.enableVertexAttribArray(rLoc.aUv);
      gl.vertexAttribPointer(rLoc.aUv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idxBuf);
      gl.drawElements(gl.TRIANGLES, buf.indexCount, gl.UNSIGNED_SHORT, 0);
    };

    const drawProjectedShadow = (
      buf: GLMeshBuffers,
      modelMat: THREE.Matrix4,
      expand: number,
      alpha: number,
      isLight: boolean
    ) => {
      gl.uniformMatrix4fv(sLoc.uModel, false, modelMat.elements);
      gl.uniformMatrix4fv(sLoc.uViewProj, false, viewProjMat.elements);
      gl.uniform1f(sLoc.uFloorY, -2.66);
      gl.uniform1f(sLoc.uExpand, expand);
      gl.uniform2f(sLoc.uLightShear, 0.11, -0.21);
      if (isLight) {
        gl.uniform3f(sLoc.uShadowColor, 0.15, 0.13, 0.11);
      } else {
        gl.uniform3f(sLoc.uShadowColor, 0.01, 0.012, 0.016);
      }
      gl.uniform1f(sLoc.uShadowAlpha, alpha);

      gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
      gl.enableVertexAttribArray(sLoc.aPosition);
      gl.vertexAttribPointer(sLoc.aPosition, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idxBuf);
      gl.drawElements(gl.TRIANGLES, buf.indexCount, gl.UNSIGNED_SHORT, 0);
    };

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (gl.isContextLost()) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const shaderTime = now * 0.001;

      const {
        mode: activeMode,
        theme: curTheme,
        activeEdition: desiredEd,
        sequenceCommand: desiredCmd,
        ringGlowCommand: desiredGlow,
        isCelebratingModalOpen: modalOpen,
        onEntranceHudReady: hudReadyCb,
        onEntranceComplete: entranceDoneCb,
        onRevealReady: revealCb,
        onSequenceComplete: seqDoneCb,
      } = propsRef.current;

      const isLight = curTheme === "light";

      // Dispatch Celebrate / Replay / Snap commands
      if (desiredCmd && desiredCmd.id > appliedCmdId) {
        appliedCmdId = desiredCmd.id;
        if (isEntranceActive) {
          isEntranceActive = false;
          if (!entranceHudFired) {
            entranceHudFired = true;
            hudReadyCb?.();
          }
          entranceDoneCb?.();
        }
        finishDrag();
        physics.resetInteractionVelocities();

        if (desiredCmd.kind === "snap") {
          cinematicAudio.stopActiveSequence(0.1);
          isTimelineActive = false;
          fromEd = desiredCmd.toEdition;
          toEd = desiredCmd.toEdition;
          seqDoneCb?.(desiredCmd.id, "snap");
        } else {
          isTimelineActive = true;
          timelineElapsed = 0;
          activeCmdKind = desiredCmd.kind;
          openModalOnReveal =
            desiredCmd.openModalOnReveal ?? desiredCmd.kind === "replay-full";
          revealFired = false;
          fromEd = desiredCmd.fromEdition;
          toEd = desiredCmd.toEdition;
          forwardStyle = desiredCmd.styleOverride ?? desiredCmd.toEdition.evolutionStyle;
          playbackRate = Math.max(0.25, Math.min(2.0, desiredCmd.playbackRate ?? 1.0));
          rewindDur =
            desiredCmd.kind === "replay-full"
              ? EVOLUTION_TIMING_CONSTANTS.REWIND_DURATION_SEC
              : 0;
          forwardDur = desiredCmd.toEdition.hasInnerSovereignRing
            ? EVOLUTION_TIMING_CONSTANTS.ANNIVERSARY_FORWARD_SEC
            : EVOLUTION_TIMING_CONSTANTS.STANDARD_FORWARD_SEC;
          cinematicAudio.playEvolutionSequence(desiredCmd.toEdition, {
            rewindDurationSec: rewindDur / playbackRate,
            forwardDurationSec: forwardDur / playbackRate,
            impactNorm: EVOLUTION_TIMING_CONSTANTS.IMPACT_NORM,
            rippleReleaseNorm: EVOLUTION_TIMING_CONSTANTS.RIPPLE_RELEASE_NORM,
            resolveNorm: EVOLUTION_TIMING_CONSTANTS.RESOLVE_NORM,
          });
        }
      } else if (!isTimelineActive) {
        fromEd = desiredEd;
        toEd = desiredEd;
      }

      if (desiredGlow && desiredGlow.id > appliedGlowId && !isTimelineActive && !isEntranceActive) {
        appliedGlowId = desiredGlow.id;
        if (desiredGlow.target === "zed" || desiredGlow.target === "both") zedGlowElapsed = 0;
        if (desiredGlow.target === "nhic" || desiredGlow.target === "both") nhicGlowElapsed = 0;
      }

      // Entrance choreography
      let entranceFrame = isEntranceActive
        ? evaluateEntranceFrame(Math.min(1, entranceElapsed / ENTRANCE_TIMING.DURATION_SEC), false)
        : null;
      if (isEntranceActive) {
        interactionState = "entrance";
        entranceElapsed += dt;
        const eNorm = Math.min(1, entranceElapsed / ENTRANCE_TIMING.DURATION_SEC);
        entranceFrame = evaluateEntranceFrame(eNorm, false);
        if (!entranceHudFired && eNorm >= ENTRANCE_TIMING.HUD_REVEAL_NORM) {
          entranceHudFired = true;
          hudReadyCb?.();
        }
        if (eNorm >= 1) {
          isEntranceActive = false;
          entranceFrame = null;
          interactionState = modalOpen ? "celebration" : "returning-to-ambient";
          setCursorMode("grab");
          entranceDoneCb?.();
        }
      }

      // Evolution timeline
      let evoFrame: EvolutionFrameKinematics = IDLE_EVOLUTION_FRAME;
      if (isTimelineActive) {
        timelineElapsed += dt * playbackRate;
        const totalDur = rewindDur + forwardDur;
        if (rewindDur > 0 && timelineElapsed < rewindDur) {
          interactionState = "replay-rewind";
          evoFrame = evaluateRewindFrame(Math.min(1, timelineElapsed / rewindDur));
        } else {
          interactionState = "evolving";
          const tNorm = Math.min(1, Math.max(0, timelineElapsed - rewindDur) / forwardDur);
          evoFrame = EVOLUTION_STYLE_MODULES[forwardStyle].evaluateFrame(tNorm);
          if (!revealFired && tNorm >= EVOLUTION_TIMING_CONSTANTS.REVEAL_READY_NORM) {
            revealFired = true;
            revealCb?.(appliedCmdId, activeCmdKind ?? "evolve", openModalOnReveal);
          }
        }
        if (timelineElapsed >= totalDur) {
          const doneKind = activeCmdKind ?? "evolve";
          isTimelineActive = false;
          fromEd = toEd;
          interactionState = modalOpen ? "celebration" : "returning-to-ambient";
          setCursorMode("grab");
          seqDoneCb?.(appliedCmdId, doneKind);
        }
      }

      if (!isEntranceActive && !isTimelineActive) {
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
      }

      const activeEd = isTimelineActive ? toEd : desiredEd;
      if (
        interactionState === "ambient" ||
        interactionState === "celebration" ||
        interactionState === "returning-to-ambient"
      ) {
        ambientPhase += dt * (modalOpen ? 1.25 : activeMode === "celebration" ? 1.12 : 1.0);
      }

      if (isTimelineActive) {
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
        const decay = 1 - Math.exp(-3.4 * dt);
        smoothCinYaw *= 1 - decay;
        smoothCinPitch *= 1 - decay;
        smoothCinSpread *= 1 - decay;
        smoothCinTilt *= 1 - decay;
        smoothCamDolly *= 1 - decay;
      }

      const kin = activeEd.kinematics;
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
        cinematicGroupYaw: smoothCinYaw,
        cinematicGroupPitch: smoothCinPitch,
        cinematicRingSpreadZ: smoothCinSpread,
        cinematicRingTiltDelta: smoothCinTilt,
      });

      const desiredScale = entranceFrame
        ? entranceFrame.sculptureScale
        : (modalOpen ? 1.035 : 1.0) * (isTimelineActive ? evoFrame.sculptureScaleMultiplier : 1);
      currentScale += (desiredScale - currentScale) * (1 - Math.exp(-7.5 * dt));

      const targetCamZ =
        baseCameraZ + smoothCamDolly + (entranceFrame ? 0 : Math.sin(ambientPhase * 0.55) * 0.1);
      smoothCamZ += (targetCamZ - smoothCamZ) * (1 - Math.exp(-5.8 * dt));
      camera.position.set(0, 0, smoothCamZ);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      viewProjMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

      const ptrLerp = 1 - Math.exp(-4.8 * dt);
      pointerLightPos.x += (pointerNdc.x * 4.2 - pointerLightPos.x) * ptrLerp;
      pointerLightPos.y += (pointerNdc.y * 2.8 - pointerLightPos.y) * ptrLerp;

      scaleVec.setScalar(currentScale);
      groupMat.compose(physOut.groupPosition, physOut.groupQuaternion, scaleVec);

      ringMat.compose(physOut.ringA.position, physOut.ringA.quaternion, unitVec);
      modelMatA.multiplyMatrices(groupMat, ringMat);

      ringMat.compose(physOut.ringB.position, physOut.ringB.quaternion, unitVec);
      modelMatB.multiplyMatrices(groupMat, ringMat);

      // Update ring touch glow envelopes
      const evalGlow = (elapsed: number) => {
        if (elapsed < 0 || elapsed >= 2.4) return { power: 0, sweep: 0 };
        const u = elapsed / 2.4;
        const att = Math.min(1, u / 0.14);
        const dec = u <= 0.34 ? 1 : Math.pow(1 - (u - 0.34) / 0.66, 2.15);
        return {
          power: att * att * (3 - 2 * att) * dec,
          sweep: -Math.PI * 0.4 + (1 - Math.pow(1 - u, 2.2)) * Math.PI * 2.15,
        };
      };
      if (zedGlowElapsed >= 0) {
        zedGlowElapsed += dt;
        if (zedGlowElapsed >= 2.4) zedGlowElapsed = -1;
      }
      if (nhicGlowElapsed >= 0) {
        nhicGlowElapsed += dt;
        if (nhicGlowElapsed >= 2.4) nhicGlowElapsed = -1;
      }
      const zedGlow = evalGlow(zedGlowElapsed);
      const nhicGlow = evalGlow(nhicGlowElapsed);

      updateGlowBackdrop(
        activeEd.atmosphere.centerGlowHex,
        activeEd.atmosphere.centerGlowAlpha * (entranceFrame ? entranceFrame.atmosphereFactor : 1),
        isLight
      );

      // Clear framebuffer
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Pass 1: Live projected 2-ring studio floor shadow (soft penumbra + tighter contact core)
      gl.useProgram(shadowProg);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);

      const sAlpha =
        activeEd.atmosphere.shadowOpacity *
        (entranceFrame ? entranceFrame.shadowFactor : 1) *
        (isLight ? 0.14 : 0.24);
      drawProjectedShadow(outerBuf, modelMatA, 2.2, sAlpha * 0.65, isLight);
      drawProjectedShadow(innerBuf, modelMatB, 2.0, sAlpha * 0.65, isLight);
      drawProjectedShadow(outerBuf, modelMatA, 0.5, sAlpha, isLight);
      drawProjectedShadow(innerBuf, modelMatB, 0.4, sAlpha, isLight);

      // Pass 2: Full Hardware Z-Buffered Cook-Torrance PBR 3D Metallic Rings
      gl.useProgram(ringProg);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);

      const waveProg = isTimelineActive ? evoFrame.shaderWaveProgress : 1.0;
      const envScale = entranceFrame ? entranceFrame.envMapFactor : 1.0;
      const revealSweep = isTimelineActive
        ? evoFrame.revealSweep
        : entranceFrame
          ? entranceFrame.revealSweep
          : -1.0;
      const exposure = activeEd.lighting.exposure;

      drawMesh(
        outerBuf,
        modelMatA,
        fromEd.primaryMaterial,
        toEd.primaryMaterial,
        toEd.evolutionEdgeColor,
        toEd.impactColor,
        waveProg,
        isTimelineActive ? evoFrame.awakeningEnergy : 0,
        isTimelineActive ? evoFrame.accumulationEnergy : 0,
        isTimelineActive ? evoFrame.impactPulse : 0,
        isTimelineActive ? evoFrame.morphIntensity : 0,
        revealSweep,
        zedGlow.power,
        zedGlow.sweep,
        envScale,
        shaderTime,
        isLight,
        exposure
      );

      drawMesh(
        innerBuf,
        modelMatB,
        fromEd.secondaryMaterial,
        toEd.secondaryMaterial,
        toEd.evolutionEdgeColor,
        toEd.impactColor,
        waveProg,
        isTimelineActive ? evoFrame.awakeningEnergy : 0,
        isTimelineActive ? evoFrame.accumulationEnergy : 0,
        isTimelineActive ? evoFrame.impactPulse : 0,
        isTimelineActive ? evoFrame.morphIntensity : 0,
        revealSweep,
        nhicGlow.power,
        nhicGlow.sweep,
        envScale,
        shaderTime,
        isLight,
        exposure
      );

      if (activeEd.hasInnerSovereignRing) {
        haloEuler.set(
          THREE.MathUtils.degToRad(56) + Math.sin(shaderTime * 0.65) * 0.14,
          shaderTime * 0.45,
          0
        );
        haloQuat.setFromEuler(haloEuler);
        ringMat.compose(zeroPos, haloQuat, unitVec);
        modelMatHalo.multiplyMatrices(groupMat, ringMat);
        drawMesh(
          haloBuf,
          modelMatHalo,
          fromEd.innerRingMaterial ?? fromEd.primaryMaterial,
          toEd.innerRingMaterial ?? toEd.primaryMaterial,
          toEd.evolutionEdgeColor,
          toEd.impactColor,
          waveProg,
          isTimelineActive ? evoFrame.awakeningEnergy : 0,
          isTimelineActive ? evoFrame.accumulationEnergy : 0,
          isTimelineActive ? evoFrame.impactPulse : 0,
          0,
          revealSweep,
          0,
          0,
          envScale,
          shaderTime,
          isLight,
          exposure
        );
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        finishDrag();
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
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

      const delBuf = (b: GLMeshBuffers) => {
        gl.deleteBuffer(b.posBuf);
        gl.deleteBuffer(b.normBuf);
        gl.deleteBuffer(b.uvBuf);
        gl.deleteBuffer(b.idxBuf);
      };
      delBuf(outerBuf);
      delBuf(innerBuf);
      delBuf(haloBuf);
      gl.deleteProgram(ringProg);
      gl.deleteProgram(shadowProg);
    };
  }, []);

  if (webgl1Failed) {
    return (
      <SculptureCanvas2DFallback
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

  return (
    <div
      className={`absolute inset-0 w-full h-full overflow-hidden ${
        cursorMode === "grabbing" ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      <div
        ref={glowLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Interactive 3D intertwined sculpture — ${activeEdition.name}`}
        className="block w-full h-full touch-none select-none"
        style={{
          touchAction: "none",
          WebkitUserSelect: "none",
        }}
      />
    </div>
  );
}
