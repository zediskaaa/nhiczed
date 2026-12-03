import * as THREE from "three";

export type RenderQualityTier = "high" | "balanced" | "compatibility";

export interface WebGLCapabilityReport {
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxTextureImageUnits: number;
  maxFragmentUniformVectors: number;
  maxSamples: number;
  supportsHighpFragment: boolean;
  /** Verified via live 4×4 RGBA16F FBO completeness test (never assumed by OS). */
  supportsHalfFloatRT: boolean;
  supportsFloatLinear: boolean;
  isSoftwareRenderer: boolean;
  unmaskedRenderer: string | null;
  isReducedContext: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
}

export interface RenderQualityProfile {
  tier: RenderQualityTier;
  maxDpr: number;
  /** Cap total framebuffer pixels so high-DPI Retina tablets never exhaust GPU tile memory. */
  maxCanvasPixels: number;
  outerCurveSegments: number;
  outerProfileSegments: number;
  innerCurveSegments: number;
  innerProfileSegments: number;
  haloCurveSegments: number;
  shadowMapSize: number;
  shadowMapType: THREE.ShadowMapType;
  contactShadowResolution: number;
  contactShadowEveryNFrames: number;
  particleCount: number;
  enableIridescence: boolean;
  enableClearcoat: boolean;
  /** Uses full HDR HalfFloat PMREMGenerator studio lighting when verified supported. */
  useHdrPmrem: boolean;
  /** Compensates direct studio light intensities slightly if LDR equirectangular fallback is used. */
  directLightCompensation: number;
}

export interface CompatibleRendererOptions {
  alpha?: boolean;
  antialias?: boolean;
  preferHighPerformance?: boolean;
}

export interface CompatibleRendererResult {
  renderer: THREE.WebGLRenderer;
  isReducedQuality: boolean;
  capabilities: WebGLCapabilityReport;
  qualityProfile: RenderQualityProfile;
}

/**
 * Detects iOS / iPadOS WebKit browsers (including iPadOS 13+ desktop UA where
 * navigator.platform reports "MacIntel" with touch points).
 *
 * IMPORTANT: Never use this to blindly downgrade 3D rendering quality — use
 * `probeWebGLCapabilities()` for rendering decisions. This helper is reserved
 * strictly for WebKit-specific platform quirks (e.g. touch/audio gestures).
 */
export function isIOSWebKit(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isClassicIOS = /iPad|iPhone|iPod/i.test(ua);
  const isModernIPad =
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  return isClassicIOS || isModernIPad;
}

/**
 * Performs an actual live RGBA16F TEXTURE_CUBE_MAP + mipmap + mip-level FBO
 * completeness probe on WebGL2 — matching EXACTLY what Three.js 0.187's
 * PMREMGenerator requires (rendering into mip levels 0..N of a HalfFloat cubemap
 * and calling gl.generateMipmap on RGBA16F cubemaps).
 *
 * Prevents silent black/dead metallic reflections on iOS/iPadOS Metal ANGLE
 * drivers or privacy-hardened browsers where HalfFloat cubemap RTT fails.
 */
function testHalfFloatRenderTargetSupport(gl: WebGL2RenderingContext): boolean {
  const hasExt = Boolean(
    gl.getExtension("EXT_color_buffer_half_float") ||
      gl.getExtension("EXT_color_buffer_float")
  );
  if (!hasExt) return false;

  // Clear any prior GL errors before probing
  while (gl.getError() !== gl.NO_ERROR) {
    // Drain
  }

  const prevFb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const prevCube = gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP);

  const cubeTex = gl.createTexture();
  const fb = gl.createFramebuffer();
  if (!cubeTex || !fb) {
    if (cubeTex) gl.deleteTexture(cubeTex);
    if (fb) gl.deleteFramebuffer(fb);
    return false;
  }

  let complete = false;
  try {
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeTex);
    gl.texParameteri(
      gl.TEXTURE_CUBE_MAP,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_CUBE_MAP,
      gl.TEXTURE_WRAP_S,
      gl.CLAMP_TO_EDGE
    );
    gl.texParameteri(
      gl.TEXTURE_CUBE_MAP,
      gl.TEXTURE_WRAP_T,
      gl.CLAMP_TO_EDGE
    );

    const size = 16;
    for (let face = 0; face < 6; face++) {
      gl.texImage2D(
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        0,
        gl.RGBA16F,
        size,
        size,
        0,
        gl.RGBA,
        gl.HALF_FLOAT,
        null
      );
    }

    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    const mipErr = gl.getError();
    if (mipErr === gl.NO_ERROR) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X,
        cubeTex,
        0
      );
      const statusLod0 = gl.checkFramebufferStatus(gl.FRAMEBUFFER);

      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X,
        cubeTex,
        1
      );
      const statusLod1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER);

      complete =
        statusLod0 === gl.FRAMEBUFFER_COMPLETE &&
        statusLod1 === gl.FRAMEBUFFER_COMPLETE &&
        gl.getError() === gl.NO_ERROR;
    }
  } catch {
    complete = false;
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, prevCube);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(cubeTex);
    while (gl.getError() !== gl.NO_ERROR) {
      // Drain error queue so downstream Three.js checks start clean
    }
  }

  return complete;
}

/**
 * Probes actual live GPU capabilities from a Three.js WebGL2 renderer without
 * relying on OS/browser assumptions.
 */
export function probeWebGLCapabilities(
  renderer: THREE.WebGLRenderer,
  isReducedContext = false
): WebGLCapabilityReport {
  const gl = renderer.getContext() as WebGL2RenderingContext;

  let maxTextureSize = 4096;
  let maxRenderbufferSize = 4096;
  let maxTextureImageUnits = 16;
  let maxFragmentUniformVectors = 256;
  let maxSamples = 4;
  let supportsHighpFragment = true;
  let supportsHalfFloatRT = false;
  let supportsFloatLinear = false;
  let unmaskedRenderer: string | null = null;

  try {
    maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
    maxRenderbufferSize =
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 4096;
    maxTextureImageUnits =
      Number(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)) || 16;
    maxFragmentUniformVectors =
      Number(gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)) || 256;
    maxSamples =
      typeof gl.MAX_SAMPLES === "number"
        ? Number(gl.getParameter(gl.MAX_SAMPLES)) || 0
        : 0;

    const highpFmt = gl.getShaderPrecisionFormat(
      gl.FRAGMENT_SHADER,
      gl.HIGH_FLOAT
    );
    supportsHighpFragment = Boolean(highpFmt && highpFmt.precision >= 23);

    supportsHalfFloatRT = testHalfFloatRenderTargetSupport(gl);
    supportsFloatLinear = Boolean(
      gl.getExtension("OES_texture_half_float_linear") ||
        gl.getExtension("OES_texture_float_linear")
    );

    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      const raw = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (typeof raw === "string" && raw.trim().length > 0) {
        unmaskedRenderer = raw.trim();
      }
    }
  } catch {
    // Preserve conservative defaults if a privacy shield blocks specific queries
  }

  const isSoftwareRenderer = Boolean(
    unmaskedRenderer &&
      /swiftshader|llvmpipe|softpipe|mesa offscreen|basic render driver|angle.*warp/i.test(
        unmaskedRenderer
      )
  );

  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;

  return {
    maxTextureSize,
    maxRenderbufferSize,
    maxTextureImageUnits,
    maxFragmentUniformVectors,
    maxSamples,
    supportsHighpFragment,
    supportsHalfFloatRT,
    supportsFloatLinear,
    isSoftwareRenderer,
    unmaskedRenderer,
    isReducedContext,
    hardwareConcurrency:
      typeof nav?.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : null,
    deviceMemoryGb:
      typeof nav?.deviceMemory === "number" ? nav.deviceMemory : null,
  };
}

/**
 * Pure capability-driven quality tier resolver.
 * Modern Apple Silicon iPads & iPhones (A12–M4 Metal GPUs) report full WebGL2,
 * HalfFloat RTT, highp precision, and >= 8192 max textures -> receive HIGH quality.
 * Devices with genuine GPU constraints receive BALANCED or COMPATIBILITY quality
 * while always preserving realistic 3D metallic rendering and core visual identity.
 */
export function resolveQualityProfile(
  caps: WebGLCapabilityReport
): RenderQualityProfile {
  const isSeverelyConstrained =
    caps.isSoftwareRenderer ||
    !caps.supportsHighpFragment ||
    caps.maxTextureSize < 4096 ||
    caps.maxTextureImageUnits < 8 ||
    !caps.supportsHalfFloatRT;

  if (isSeverelyConstrained) {
    return buildProfileForTier("compatibility", caps.supportsHalfFloatRT);
  }

  const isModeratelyConstrained =
    caps.isReducedContext ||
    (caps.deviceMemoryGb !== null && caps.deviceMemoryGb <= 2) ||
    (caps.hardwareConcurrency !== null && caps.hardwareConcurrency <= 2) ||
    caps.maxFragmentUniformVectors < 224;

  if (isModeratelyConstrained) {
    return buildProfileForTier("balanced", caps.supportsHalfFloatRT);
  }

  return buildProfileForTier("high", caps.supportsHalfFloatRT);
}

export function buildProfileForTier(
  tier: RenderQualityTier,
  supportsHalfFloatRT: boolean
): RenderQualityProfile {
  if (tier === "compatibility") {
    return {
      tier: "compatibility",
      maxDpr: 1.5,
      maxCanvasPixels: 2_200_000,
      outerCurveSegments: 144,
      outerProfileSegments: 22,
      innerCurveSegments: 132,
      innerProfileSegments: 20,
      haloCurveSegments: 112,
      shadowMapSize: 512,
      shadowMapType: THREE.PCFShadowMap,
      contactShadowResolution: 192,
      contactShadowEveryNFrames: 2,
      particleCount: 110,
      enableIridescence: false,
      enableClearcoat: true,
      useHdrPmrem: supportsHalfFloatRT,
      directLightCompensation: supportsHalfFloatRT ? 1.0 : 1.34,
    };
  }

  if (tier === "balanced") {
    return {
      tier: "balanced",
      maxDpr: 1.85,
      maxCanvasPixels: 3_400_000,
      outerCurveSegments: 192,
      outerProfileSegments: 28,
      innerCurveSegments: 176,
      innerProfileSegments: 26,
      haloCurveSegments: 152,
      shadowMapSize: 768,
      shadowMapType: THREE.PCFSoftShadowMap,
      contactShadowResolution: 256,
      contactShadowEveryNFrames: 1,
      particleCount: 180,
      enableIridescence: true,
      enableClearcoat: true,
      useHdrPmrem: supportsHalfFloatRT,
      directLightCompensation: supportsHalfFloatRT ? 1.0 : 1.28,
    };
  }

  return {
    tier: "high",
    maxDpr: 2.0,
    maxCanvasPixels: 4_600_000,
    outerCurveSegments: 240,
    outerProfileSegments: 36,
    innerCurveSegments: 216,
    innerProfileSegments: 32,
    haloCurveSegments: 192,
    shadowMapSize: 1024,
    shadowMapType: THREE.PCFSoftShadowMap,
    contactShadowResolution: 384,
    contactShadowEveryNFrames: 1,
    particleCount: 260,
    enableIridescence: true,
    enableClearcoat: true,
    useHdrPmrem: supportsHalfFloatRT,
    directLightCompensation: supportsHalfFloatRT ? 1.0 : 1.25,
  };
}

/**
 * Computes crisp Retina pixel ratio bounded by both tier `maxDpr` and total
 * framebuffer pixel budget (`maxCanvasPixels`), preventing memory exhaustion on
 * 3× Retina iPhones and 12.9" iPad Pro displays without sacrificing edge sharpness.
 */
export function computeOptimalPixelRatio(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
  profile: Pick<RenderQualityProfile, "maxDpr" | "maxCanvasPixels">
): number {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const nativeDpr = Math.max(1, devicePixelRatio || 1);
  const budgetDpr = Math.sqrt(profile.maxCanvasPixels / (safeW * safeH));
  return Math.max(1, Math.min(nativeDpr, profile.maxDpr, budgetDpr));
}

/**
 * Exact analytical bounding-sphere camera distance for the Ø 240 × 200 mm
 * sculpture across iPhone Portrait, iPhone Landscape, iPad Portrait, iPad Landscape,
 * iPad Split View, and Desktop — zero abrupt jumps or side cropping.
 */
export function computeResponsiveHeroCameraZ(
  aspect: number,
  viewportHeightPx: number,
  fovDeg = 45
): number {
  const safeAspect = Math.max(0.32, aspect || 1);
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const tanHalfH = tanHalfV * safeAspect;

  // Compact landscape heights (e.g. iPhone Landscape 844×390) get extra vertical breathing room
  const compactLandscapeBlend =
    viewportHeightPx < 520
      ? THREE.MathUtils.clamp((520 - viewportHeightPx) / 140, 0, 1)
      : 0;
  const requiredHalfV = 3.127 + compactLandscapeBlend * 0.34;
  const zForVertical = requiredHalfV / tanHalfV;

  // Smooth horizontal clearance: bold prominence on narrow phones, generous margin on tablets/split view
  const tabletBlend = THREE.MathUtils.smoothstep(safeAspect, 0.52, 0.92);
  const requiredHalfH = THREE.MathUtils.lerp(2.96, 3.38, tabletBlend);
  const zForHorizontal = requiredHalfH / tanHalfH;

  return THREE.MathUtils.clamp(Math.max(zForVertical, zForHorizontal), 7.55, 14.6);
}

/**
 * Gradual, unobtrusive runtime FPS monitor.
 * Never reacts to single-frame GC spikes or hidden tabs; only signals a gentle
 * tier step-down if sustained frame rate genuinely stays low.
 */
export class AdaptiveQualityMonitor {
  private tier: RenderQualityTier;
  private emaFrameMs = 16.67;
  private lowFpsAccumSec = 0;
  private warmupSec = 0;

  constructor(initialTier: RenderQualityTier) {
    this.tier = initialTier;
  }

  public get currentTier(): RenderQualityTier {
    return this.tier;
  }

  /**
   * Feeds a frame delta (seconds) and returns the new tier ONLY when a smooth
   * downgrade should be applied (otherwise returns null).
   */
  public sample(dtSec: number): RenderQualityTier | null {
    if (this.tier === "compatibility") return null;
    if (dtSec <= 0.001 || dtSec > 0.25) return null;

    this.warmupSec += dtSec;
    if (this.warmupSec < 2.2) return null;

    const frameMs = dtSec * 1000;
    this.emaFrameMs = this.emaFrameMs * 0.92 + frameMs * 0.08;

    const thresholdMs = this.tier === "high" ? 26.5 : 37.0; // ~38 fps -> balanced, ~27 fps -> compatibility
    const holdSeconds = this.tier === "high" ? 2.6 : 3.0;

    if (this.emaFrameMs > thresholdMs) {
      this.lowFpsAccumSec += dtSec;
      if (this.lowFpsAccumSec >= holdSeconds) {
        this.lowFpsAccumSec = 0;
        this.emaFrameMs = 18.0;
        this.tier = this.tier === "high" ? "balanced" : "compatibility";
        return this.tier;
      }
    } else {
      this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - dtSec * 0.7);
    }

    return null;
  }
}

/**
 * Resilient WebGL2 renderer factory designed for Safari/Brave/Chrome on iOS &
 * iPadOS as well as Android and Desktop GPUs.
 *
 * Key optimizations for Apple TBDR GPUs (Metal ANGLE):
 * - Explicitly sets `stencil: false` on ALL attempts, reducing tile memory usage
 *   so native MSAA (`antialias: true`) succeeds reliably on iPad & iPhone.
 * - Preserves `antialias: true` across power-preference fallbacks BEFORE ever
 *   dropping antialiasing.
 * - Probes real live GPU capabilities immediately after context creation.
 */
export function createCompatibleWebGLRenderer(
  options: CompatibleRendererOptions = {}
): CompatibleRendererResult | null {
  const alpha = options.alpha ?? true;
  const wantAA = options.antialias ?? true;
  const wantHighPerf = options.preferHighPerformance !== false;

  const attempts: Array<{
    params: THREE.WebGLRendererParameters;
    reduced: boolean;
  }> = [
    // Tier 1: Full MSAA + optimal tile memory (stencil disabled)
    {
      params: {
        antialias: wantAA,
        alpha,
        depth: true,
        stencil: false,
        powerPreference: wantHighPerf ? "high-performance" : "default",
        preserveDrawingBuffer: false,
      },
      reduced: false,
    },
    // Tier 2: Keep MSAA antialiasing with default power preference (Brave iPad / WebKit safe)
    {
      params: {
        antialias: wantAA,
        alpha,
        depth: true,
        stencil: false,
        powerPreference: "default",
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false,
      },
      reduced: false,
    },
    // Tier 3: Drop MSAA only if driver explicitly rejected multisampled alpha FBO
    {
      params: {
        antialias: false,
        alpha,
        depth: true,
        stencil: false,
        powerPreference: "default",
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false,
      },
      reduced: true,
    },
    // Tier 4: Bare minimum WebGL2 context
    {
      params: {
        alpha,
        depth: true,
        stencil: false,
        antialias: false,
      },
      reduced: true,
    },
  ];

  for (const attempt of attempts) {
    try {
      const renderer = new THREE.WebGLRenderer(attempt.params);
      const gl = renderer.getContext();
      if (gl && !gl.isContextLost()) {
        const capabilities = probeWebGLCapabilities(renderer, attempt.reduced);
        const qualityProfile = resolveQualityProfile(capabilities);
        return {
          renderer,
          isReducedQuality: attempt.reduced,
          capabilities,
          qualityProfile,
        };
      }
      renderer.dispose();
    } catch {
      // Try next safer attribute combination
    }
  }

  return null;
}

/**
 * Generates a high-contrast procedural equirectangular studio softbox map
 * supporting BOTH Dark Obsidian Studio and Light Sunlit Alabaster Gallery.
 * Used cleanly if HalfFloat PMREM RTT is unavailable on a constrained GPU.
 */
export function createCanvasStudioEquirectTexture(
  theme: "dark" | "light" = "dark"
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    if (theme === "light") {
      bg.addColorStop(0, "#e8e4dc");
      bg.addColorStop(0.28, "#8c939c");
      bg.addColorStop(0.55, "#464d56");
      bg.addColorStop(0.82, "#b5b0a6");
      bg.addColorStop(1, "#ddd7cc");
    } else {
      bg.addColorStop(0, "#242a32");
      bg.addColorStop(0.32, "#12171d");
      bg.addColorStop(0.65, "#090b0e");
      bg.addColorStop(1, "#1c222a");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const drawSoftbox = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      color: string,
      alpha: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, color);
      grad.addColorStop(0.58, color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (theme === "light") {
      // Bright alabaster softboxes + architectural dark contrast flags for sculptural metallic edges
      drawSoftbox(width * 0.28, height * 0.2, 145, 48, "#fffdf8", 1.0);
      drawSoftbox(width * 0.78, height * 0.42, 95, 102, "#f4f0e8", 0.92);
      drawSoftbox(width * 0.14, height * 0.56, 86, 78, "#dce1e8", 0.72);
      drawSoftbox(width * 0.52, height * 0.24, 118, 38, "#ffffff", 0.88);
      drawSoftbox(width * 0.36, height * 0.52, 54, 86, "#161a20", 0.86);
      drawSoftbox(width * 0.64, height * 0.64, 50, 78, "#1b2028", 0.82);
    } else {
      drawSoftbox(width * 0.28, height * 0.22, 136, 46, "#ffffff", 0.98);
      drawSoftbox(width * 0.78, height * 0.42, 94, 98, "#e3eaf0", 0.86);
      drawSoftbox(width * 0.14, height * 0.56, 86, 78, "#a6b1bc", 0.62);
      drawSoftbox(width * 0.52, height * 0.24, 115, 36, "#f2f6fb", 0.82);
      drawSoftbox(width * 0.5, height * 0.84, 150, 42, "#4e5862", 0.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStudioLightRigScene(
  theme: "dark" | "light",
  hdrScale: number
): { scene: THREE.Scene; dispose: () => void } {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(
    theme === "light" ? 0x646c75 : 0x080a0c
  );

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
      color: new THREE.Color(colorHex).multiplyScalar(intensity * hdrScale),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  if (theme === "light") {
    // Sunlit Museum Gallery Softbox Rig + dark architectural contrast flags
    addLightPanel(18, 7, 0xfffcf7, 2.75, [-3.4, 9.0, 5.8], [0, 0, 0]);
    addLightPanel(6.5, 14, 0xf2eee7, 2.15, [9.2, 2.0, 4.4], [0, 0, 0]);
    addLightPanel(7, 12, 0xd8dce2, 1.48, [-9.6, -1.2, 3.6], [0, 0, 0]);
    addLightPanel(18, 9, 0xeae5dc, 1.15, [0, -8.8, 2.4], [0, 0, 0]);
    addLightPanel(6.5, 11, 0x161a20, 0.35, [-6.5, 2.2, 7.6], [0, 0, 0]);
    addLightPanel(5.5, 10, 0x1a1f26, 0.35, [6.2, -3.5, 7.2], [0, 0, 0]);
    addLightPanel(14, 5, 0xf7f5f0, 1.9, [0, 5.6, -8.2], [0, 0, 0]);
  } else {
    // Multi-panel Dark Obsidian Studio softbox reflections
    addLightPanel(15, 5.5, 0xf0f2f4, 2.6, [-3.8, 8.8, 6.2], [0, 0, 0]);
    addLightPanel(5.5, 13.5, 0xc6cdd2, 2.05, [9.2, 1.8, 4.6], [0, 0, 0]);
    addLightPanel(6.5, 11.5, 0x8b969c, 1.28, [-9.6, -1.6, 3.6], [0, 0, 0]);
    addLightPanel(16, 8, 0x30383d, 0.74, [0, -8.8, 2.2], [0, 0, 0]);
    addLightPanel(12, 4.5, 0xdce4ea, 1.65, [0, 5.8, -8.2], [0, 0, 0]);
  }

  return {
    scene: envScene,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * Core WebGL2-universal RGBA8 hardware-mipmapped studio cubemap PMREM fallback.
 * Uses ONLY core mandatory UnsignedByteType RGBA8 (ZERO HalfFloat extensions
 * required) and marks `isPMREMTexture = true` with matching mip metadata so
 * Three.js 0.187 samples full 360° reflections via native `textureLod(envMap)`
 * without invoking HalfFloat PMREMGenerator!
 */
function createRgba8CubePmremTarget(
  renderer: THREE.WebGLRenderer,
  theme: "dark" | "light"
): THREE.WebGLCubeRenderTarget {
  const cubeSize = 128;
  const rt = new THREE.WebGLCubeRenderTarget(cubeSize, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    colorSpace: THREE.LinearSRGBColorSpace,
    depthBuffer: false,
    stencilBuffer: false,
  });

  const rig = buildStudioLightRigScene(theme, 0.48);
  const prevToneMapping = renderer.toneMapping;
  const prevShadowEnabled = renderer.shadowMap.enabled;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false;

  const cubeCam = new THREE.CubeCamera(0.1, 100, rt);
  cubeCam.update(renderer, rig.scene);

  renderer.toneMapping = prevToneMapping;
  renderer.shadowMap.enabled = prevShadowEnabled;
  rig.dispose();

  // Populate mip level descriptors matching Three.js 0.187 PMREM shader expectations (128 -> 4)
  const mipmaps: Array<{ width: number; height: number }> = [];
  for (let s = cubeSize; s >= 4; s >>= 1) {
    mipmaps.push({ width: s, height: s });
  }
  const tex = rt.texture as THREE.CubeTexture & { isPMREMTexture?: boolean };
  tex.mipmaps = mipmaps as unknown as THREE.CubeTexture["mipmaps"];
  tex.isPMREMTexture = true;
  tex.name = `StudioRGBA8PMREM_${theme}`;
  return rt;
}

/**
 * Generates BOTH Dark Obsidian Studio and Light Sunlit Gallery environment maps
 * using a single shared PMREMGenerator (cutting startup GPU memory & compile
 * overhead in half on iOS/iPadOS) with verified HalfFloat cubemap RTT probing.
 * Automatically falls back to a 100% WebGL2-universal RGBA8 cubemap PMREM if
 * HalfFloat cubemap rendering is unsupported or fails.
 */
export function createStudioEnvironmentMapPair(
  renderer: THREE.WebGLRenderer,
  capabilities: WebGLCapabilityReport
): {
  darkEnvTexture: THREE.Texture;
  lightEnvTexture: THREE.Texture;
  isHdrPmrem: boolean;
  dispose: () => void;
} {
  const buildFallbackPair = () => {
    const darkRt = createRgba8CubePmremTarget(renderer, "dark");
    const lightRt = createRgba8CubePmremTarget(renderer, "light");
    return {
      darkEnvTexture: darkRt.texture,
      lightEnvTexture: lightRt.texture,
      isHdrPmrem: false,
      dispose: () => {
        darkRt.dispose();
        lightRt.dispose();
      },
    };
  };

  if (!capabilities.supportsHalfFloatRT) {
    return buildFallbackPair();
  }

  let pmrem: THREE.PMREMGenerator | null = null;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileCubemapShader();

    const buildFromRig = (theme: "dark" | "light"): THREE.WebGLRenderTarget => {
      const rig = buildStudioLightRigScene(theme, 1.0);
      const rt = pmrem!.fromScene(rig.scene, 0.04);
      rig.dispose();
      return rt;
    };

    const darkRt = buildFromRig("dark");
    const lightRt = buildFromRig("light");
    pmrem.dispose();

    const gl = renderer.getContext();
    const glErr = gl.getError();
    if (glErr === gl.INVALID_FRAMEBUFFER_OPERATION) {
      darkRt.dispose();
      lightRt.dispose();
      return buildFallbackPair();
    }

    return {
      darkEnvTexture: darkRt.texture,
      lightEnvTexture: lightRt.texture,
      isHdrPmrem: true,
      dispose: () => {
        darkRt.dispose();
        lightRt.dispose();
      },
    };
  } catch {
    pmrem?.dispose();
    return buildFallbackPair();
  }
}
