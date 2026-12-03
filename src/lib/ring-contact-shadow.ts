import * as THREE from "three";
import {
  INNER_RING_SPEC,
  OUTER_RING_SPEC,
  evalRingSpinePoint,
} from "@/lib/sculpture-geometry";

const SHADOW_SPAN = 11.4;
const SHADOW_HALF = SHADOW_SPAN * 0.5;
const BASE_FLOOR_Y = -2.66;
const SHADOW_CAM_HEIGHT = 6.8;
const MAX_SHADOW_HEIGHT = 6.2;

const CAPTURE_VERTEX_SHADER = /* glsl */ `
  uniform float uFloorY;
  uniform float uMaxHeight;
  uniform vec2 uLightShear;
  varying float vHeightAboveFloor;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float h = max(0.0, worldPos.y - uFloorY);
    vHeightAboveFloor = h;

    // Gentle architectural studio skylight angle (slightly top-left-front -> casts shadow subtly right-back)
    worldPos.x += h * uLightShear.x;
    worldPos.z += h * uLightShear.y;

    vec4 clipPos = projectionMatrix * viewMatrix * worldPos;

    // Map height above floor [0..uMaxHeight] -> clip Z [-0.98..+0.98]
    // so standard depthTest (LEQUAL) ALWAYS keeps the lowest, closest-to-floor ring surface!
    float normH = clamp(h / uMaxHeight, 0.0, 1.0);
    clipPos.z = (normH * 1.96 - 0.98) * clipPos.w;

    gl_Position = clipPos;
  }
`;

const CAPTURE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uMaxHeight;
  varying float vHeightAboveFloor;

  void main() {
    float h = max(0.0, vHeightAboveFloor);

    // R channel: Tight, crisp near-floor contact occlusion beneath the lowest arcs of ZED & NHIC
    float ncBase = clamp(1.0 - h / 2.25, 0.0, 1.0);
    float nearContact = ncBase > 0.0001 ? pow(ncBase, 1.55) : 0.0;

    // G channel: Complete dual-ring architectural silhouette preserving both intertwined loops
    float frBase = clamp(1.0 - h / uMaxHeight, 0.0, 1.0);
    float fullRing = frBase > 0.0001 ? pow(frBase, 0.72) : 0.0;

    gl_FragColor = vec4(nearContact, fullRing, 0.0, 1.0);
  }
`;

const BLUR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uTexelStep;
  varying vec2 vUv;

  void main() {
    // Smooth 9-tap separable Gaussian kernel (normalized weights summing to 1.0)
    vec4 sum = texture2D(uSource, vUv) * 0.22702703;
    sum += texture2D(uSource, vUv + uTexelStep * 1.0) * 0.19459459;
    sum += texture2D(uSource, vUv - uTexelStep * 1.0) * 0.19459459;
    sum += texture2D(uSource, vUv + uTexelStep * 2.0) * 0.12162162;
    sum += texture2D(uSource, vUv - uTexelStep * 2.0) * 0.12162162;
    sum += texture2D(uSource, vUv + uTexelStep * 3.0) * 0.05405405;
    sum += texture2D(uSource, vUv - uTexelStep * 3.0) * 0.05405405;
    sum += texture2D(uSource, vUv + uTexelStep * 4.0) * 0.01621622;
    sum += texture2D(uSource, vUv - uTexelStep * 4.0) * 0.01621622;
    gl_FragColor = sum;
  }
`;

const FLOOR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOOR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTightShadow;
  uniform sampler2D uSoftShadow;
  uniform vec3 uShadowColor;
  uniform float uContactWeight;
  uniform float uSilhouetteWeight;
  uniform float uPenumbraWeight;
  uniform float uMasterOpacity;
  varying vec2 vUv;

  void main() {
    // Seamless radial edge fade so floor boundaries are completely invisible
    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeFade = 1.0 - smoothstep(0.68, 0.98, length(centered));

    vec2 tightSample = texture2D(uTightShadow, vUv).rg;
    vec2 softSample = texture2D(uSoftShadow, vUv).rg;

    // 3-layer realistic gallery shadow:
    // 1. Tight near-floor contact core hugging the lowest arcs of both rings
    // 2. Sculpted twin-ring mid-silhouette revealing both intertwined elliptical bands
    // 3. Soft museum softbox penumbra diffusion
    float density =
      tightSample.r * uContactWeight +
      tightSample.g * uSilhouetteWeight +
      (softSample.g * 0.72 + softSample.r * 0.28) * uPenumbraWeight;

    float alpha = (1.0 - exp(-density * 1.35)) * uMasterOpacity * edgeFade;
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(uShadowColor, alpha);
    #include <colorspace_fragment>
  }
`;

export interface RingContactShadowUpdateParams {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  sculptureGroup: THREE.Group;
  ringAMesh: THREE.Mesh;
  ringBMesh: THREE.Mesh;
  hiddenDuringCapture: THREE.Object3D[];
  theme: "dark" | "light";
  editionTintHex: string;
  baseOpacity: number;
  pointerShiftX: number;
  pointerShiftY: number;
}

export interface RingContactShadowRig {
  /** Horizontal studio floor mesh placed in true 3D perspective directly under the 2 rings. */
  floorMesh: THREE.Mesh;
  /** Re-projects the exact live 3D poses of both rings onto the studio floor shadow maps. */
  update: (params: RingContactShadowUpdateParams) => void;
  /** Disposes all offscreen render targets, geometries, and shaders cleanly. */
  dispose: () => void;
}

/**
 * Real-Time Physically-Aligned Dual-Ring Soft Contact Shadow Rig
 * ----------------------------------------------------------------------------
 * Projects the ACTUAL live 3D geometry of ZED (Outer Ring) and NHIC (Inner Ring)
 * onto a true perspective studio floor plane with:
 *   • Height-attenuated depth capture (lower arcs cast darker, tighter shadows;
 *     higher arcs cast softer, fainter penumbras)
 *   • Subtle studio key-light directional shear matching the overhead softbox
 *   • Dual-scale separable Gaussian blur (crisp twin-ring contact + creamy penumbra)
 *   • Warm architectural shadow tint subtly harmonized with the active metallic edition
 */
export function createRingContactShadowRig(
  requestedResolution = 384
): RingContactShadowRig {
  const resolution = Math.max(128, Math.min(512, requestedResolution));
  const resScale = resolution / 256;

  const rtRaw = new THREE.WebGLRenderTarget(resolution, resolution, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const rtScratch = new THREE.WebGLRenderTarget(resolution, resolution, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const rtTight = new THREE.WebGLRenderTarget(resolution, resolution, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const rtSoft = new THREE.WebGLRenderTarget(resolution, resolution, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  // Top-down orthographic shadow camera aligned 1:1 with the horizontal floor plane UVs:
  // camX = (+1, 0, 0) -> u, camY = (0, 0, -1) -> v, looking straight down along (0, -1, 0).
  const shadowCamera = new THREE.OrthographicCamera(
    -SHADOW_HALF,
    SHADOW_HALF,
    SHADOW_HALF,
    -SHADOW_HALF,
    0.05,
    SHADOW_CAM_HEIGHT + 4.0
  );
  shadowCamera.up.set(0, 0, -1);
  shadowCamera.position.set(0, BASE_FLOOR_Y + SHADOW_CAM_HEIGHT, 0);
  shadowCamera.lookAt(0, BASE_FLOOR_Y, 0);
  shadowCamera.updateProjectionMatrix();

  const captureMat = new THREE.ShaderMaterial({
    uniforms: {
      uFloorY: { value: BASE_FLOOR_Y },
      uMaxHeight: { value: MAX_SHADOW_HEIGHT },
      uLightShear: { value: new THREE.Vector2(0.11, -0.21) },
    },
    vertexShader: CAPTURE_VERTEX_SHADER,
    fragmentShader: CAPTURE_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    toneMapped: false,
  });

  // Fullscreen quad scene for dual-scale separable Gaussian blur passes
  const blurScene = new THREE.Scene();
  const blurCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blurGeo = new THREE.PlaneGeometry(2, 2);
  const blurMat = new THREE.ShaderMaterial({
    uniforms: {
      uSource: { value: null as THREE.Texture | null },
      uTexelStep: { value: new THREE.Vector2(1 / resolution, 0) },
    },
    vertexShader: BLUR_VERTEX_SHADER,
    fragmentShader: BLUR_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: false,
  });
  const blurQuad = new THREE.Mesh(blurGeo, blurMat);
  blurQuad.frustumCulled = false;
  blurScene.add(blurQuad);

  // Horizontal studio floor plane positioned beneath the sculpture in true 3D perspective
  const floorGeo = new THREE.PlaneGeometry(SHADOW_SPAN, SHADOW_SPAN);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uTightShadow: { value: rtTight.texture },
      uSoftShadow: { value: rtSoft.texture },
      uShadowColor: { value: new THREE.Color(0x1f1c19) },
      uContactWeight: { value: 0.68 },
      uSilhouetteWeight: { value: 0.34 },
      uPenumbraWeight: { value: 0.28 },
      uMasterOpacity: { value: 0.45 },
    },
    vertexShader: FLOOR_VERTEX_SHADER,
    fragmentShader: FLOOR_FRAGMENT_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });

  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, BASE_FLOOR_Y, 0);
  floorMesh.renderOrder = -5;
  floorMesh.frustumCulled = false;

  // Pre-cached sample spine points for ultra-fast (< 0.002 ms) exact lowest-Y floor clearance check
  const sampleOuterPts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const p = new THREE.Vector3();
    evalRingSpinePoint(
      t,
      OUTER_RING_SPEC.majorRadius,
      OUTER_RING_SPEC.minorRadius,
      OUTER_RING_SPEC.ovalFullness,
      p
    );
    sampleOuterPts.push(p);
  }
  const sampleInnerPts: THREE.Vector3[] = [];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const p = new THREE.Vector3();
    evalRingSpinePoint(
      t,
      INNER_RING_SPEC.majorRadius,
      INNER_RING_SPEC.minorRadius,
      INNER_RING_SPEC.ovalFullness,
      p
    );
    sampleInnerPts.push(p);
  }

  // Reusable scratch objects (zero per-frame allocations)
  const probeVec = new THREE.Vector3();
  const clearColorBackup = new THREE.Color();
  const lightBaseTint = new THREE.Color(0x231f1b);
  const darkBaseTint = new THREE.Color(0x020304);
  const editionTintTmp = new THREE.Color();
  const savedVisibility: boolean[] = [];

  let smoothFloorY = BASE_FLOOR_Y;

  const runBlurPass = (
    renderer: THREE.WebGLRenderer,
    sourceTex: THREE.Texture,
    destTarget: THREE.WebGLRenderTarget,
    stepX: number,
    stepY: number
  ) => {
    blurMat.uniforms.uSource.value = sourceTex;
    blurMat.uniforms.uTexelStep.value.set(stepX, stepY);
    renderer.setRenderTarget(destTarget);
    renderer.clear(true, false, false);
    renderer.render(blurScene, blurCamera);
  };

  const update = ({
    renderer,
    scene,
    sculptureGroup,
    ringAMesh,
    ringBMesh,
    hiddenDuringCapture,
    theme,
    editionTintHex,
    baseOpacity,
    pointerShiftX,
    pointerShiftY,
  }: RingContactShadowUpdateParams) => {
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) return;

    // Ensure current frame matrices are up to date so shadow has ZERO 1-frame drag lag
    sculptureGroup.updateMatrixWorld(true);

    // Compute exact lowest Y of both solid rings so the floor plane never clips a tilted/dragged ring
    let lowestY = Infinity;
    const scaleFactor = sculptureGroup.scale.y || 1;
    const outerPad = OUTER_RING_SPEC.halfWidth * scaleFactor;
    const innerPad = INNER_RING_SPEC.halfWidth * scaleFactor;

    for (let i = 0; i < sampleOuterPts.length; i++) {
      probeVec.copy(sampleOuterPts[i]).applyMatrix4(ringAMesh.matrixWorld);
      const yBottom = probeVec.y - outerPad;
      if (yBottom < lowestY) lowestY = yBottom;
    }
    for (let i = 0; i < sampleInnerPts.length; i++) {
      probeVec.copy(sampleInnerPts[i]).applyMatrix4(ringBMesh.matrixWorld);
      const yBottom = probeVec.y - innerPad;
      if (yBottom < lowestY) lowestY = yBottom;
    }

    // Keep floor rock-solid stationary at BASE_FLOOR_Y during normal orbit,
    // yielding smoothly only if a ring dips below it (e.g. aggressive vertical drag / celebration scale)
    const targetFloorY = Math.min(BASE_FLOOR_Y, lowestY - 0.04);
    smoothFloorY += (targetFloorY - smoothFloorY) * 0.25;

    floorMesh.position.y = smoothFloorY;
    shadowCamera.position.set(0, smoothFloorY + SHADOW_CAM_HEIGHT, 0);
    shadowCamera.lookAt(0, smoothFloorY, 0);
    shadowCamera.updateMatrixWorld();

    // Update capture uniforms (subtle key-light directional shear responding organically to cursor light)
    captureMat.uniforms.uFloorY.value = smoothFloorY;
    captureMat.uniforms.uLightShear.value.set(
      0.11 - pointerShiftX * 0.018,
      -0.21 + pointerShiftY * 0.012
    );

    // Save renderer state & hide non-ring objects during offscreen capture
    const prevTarget = renderer.getRenderTarget();
    const prevShadowEnabled = renderer.shadowMap.enabled;
    const prevToneMapping = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    const prevClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(clearColorBackup);

    const prevOverride = scene.overrideMaterial;
    const prevFloorVis = floorMesh.visible;
    savedVisibility.length = hiddenDuringCapture.length;
    for (let i = 0; i < hiddenDuringCapture.length; i++) {
      savedVisibility[i] = hiddenDuringCapture[i].visible;
      hiddenDuringCapture[i].visible = false;
    }
    floorMesh.visible = false;

    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);

    // 1. Capture exact dual-ring height-weighted shadow silhouette from above
    scene.overrideMaterial = captureMat;
    renderer.setRenderTarget(rtRaw);
    renderer.clear(true, true, false);
    renderer.render(scene, shadowCamera);
    scene.overrideMaterial = prevOverride;

    // 2. Tight separable Gaussian blur -> crisp yet velvety sculpted two-ring contact shadow
    const invRes = 1 / resolution;
    const tightStep = 1.12 * resScale * invRes;
    runBlurPass(renderer, rtRaw.texture, rtScratch, tightStep, 0);
    runBlurPass(renderer, rtScratch.texture, rtTight, 0, tightStep);

    // 3. Broad separable Gaussian blur on top of rtTight -> creamy museum softbox penumbra
    const softStep = 2.45 * resScale * invRes;
    runBlurPass(renderer, rtTight.texture, rtScratch, softStep, 0);
    runBlurPass(renderer, rtScratch.texture, rtSoft, 0, softStep);

    // Restore visibility & renderer state cleanly before main frame draw
    for (let i = 0; i < hiddenDuringCapture.length; i++) {
      hiddenDuringCapture[i].visible = savedVisibility[i];
    }
    floorMesh.visible = prevFloorVis;

    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(clearColorBackup, prevClearAlpha);
    renderer.autoClear = prevAutoClear;
    renderer.toneMapping = prevToneMapping;
    renderer.shadowMap.enabled = prevShadowEnabled;

    // Style floor shadow tone & weights for Light Mode (Alabaster Gallery) vs Dark Mode (Obsidian Gallery)
    if (theme === "light") {
      // Keep shadow in deep architectural stone-umber range while borrowing a whisper of edition hue
      editionTintTmp.set(editionTintHex).multiplyScalar(0.055);
      floorMat.uniforms.uShadowColor.value
        .copy(lightBaseTint)
        .lerp(editionTintTmp, 0.32);
      floorMat.uniforms.uContactWeight.value = 0.84;
      floorMat.uniforms.uSilhouetteWeight.value = 0.44;
      floorMat.uniforms.uPenumbraWeight.value = 0.24;
      floorMat.uniforms.uMasterOpacity.value = Math.min(
        0.44,
        Math.max(0, baseOpacity * 0.64)
      );
    } else {
      floorMat.uniforms.uShadowColor.value.copy(darkBaseTint);
      floorMat.uniforms.uContactWeight.value = 0.68;
      floorMat.uniforms.uSilhouetteWeight.value = 0.36;
      floorMat.uniforms.uPenumbraWeight.value = 0.32;
      floorMat.uniforms.uMasterOpacity.value = Math.min(
        0.82,
        Math.max(0, baseOpacity * 1.02)
      );
    }
  };

  const dispose = () => {
    rtRaw.dispose();
    rtScratch.dispose();
    rtTight.dispose();
    rtSoft.dispose();
    captureMat.dispose();
    blurGeo.dispose();
    blurMat.dispose();
    floorGeo.dispose();
    floorMat.dispose();
  };

  return {
    floorMesh,
    update,
    dispose,
  };
}
