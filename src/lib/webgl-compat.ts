import * as THREE from "three";

/**
 * Detects iOS / iPadOS WebKit browsers (including iPadOS 13+ desktop UA where
 * navigator.platform reports "MacIntel" with touch points, plus Safari/Chrome/Brave on iOS).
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

export interface CompatibleRendererOptions {
  alpha?: boolean;
  antialias?: boolean;
  preferHighPerformance?: boolean;
}

/**
 * Resilient WebGL2 renderer factory designed specifically for iOS / iPadOS WebKit
 * (Safari, Brave iOS, Chrome iOS) as well as desktop GPUs.
 *
 * Why needed:
 * - Three.js r163+ requires WebGL2 and throws immediately if multisampled alpha FBOs
 *   or `powerPreference: "high-performance"` are rejected by Apple Metal ANGLE or
 *   privacy-hardened browsers (such as Brave iOS).
 * - Progressive fallback tries full quality first, then iOS-safe defaults, then
 *   minimal WebGL2 before reporting genuine unavailability.
 */
export function createCompatibleWebGLRenderer(
  options: CompatibleRendererOptions = {}
): { renderer: THREE.WebGLRenderer; isReducedQuality: boolean } | null {
  const ios = isIOSWebKit();
  const alpha = options.alpha ?? true;
  const wantAA = options.antialias ?? true;

  const attempts: Array<{
    params: THREE.WebGLRendererParameters;
    reduced: boolean;
  }> = [
    {
      params: {
        antialias: wantAA,
        alpha,
        powerPreference:
          ios || options.preferHighPerformance === false
            ? "default"
            : "high-performance",
        preserveDrawingBuffer: false,
      },
      reduced: false,
    },
    {
      params: {
        antialias: false,
        alpha,
        powerPreference: "default",
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false,
      },
      reduced: true,
    },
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
        return { renderer, isReducedQuality: attempt.reduced };
      }
      renderer.dispose();
    } catch {
      // Try next safer attribute combination
    }
  }

  return null;
}

/**
 * Creates a procedural equirectangular studio softbox environment texture using
 * pure 2D Canvas (zero HalfFloat / PMREM FBO requirement). Used as an automatic
 * fallback if PMREMGenerator throws on constrained iOS/mobile GPUs.
 */
export function createCanvasStudioEquirectTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep studio obsidian floor/ceiling gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#1d2228");
    bg.addColorStop(0.32, "#101419");
    bg.addColorStop(0.65, "#090b0e");
    bg.addColorStop(1, "#181d23");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Overhead key softbox reflection strip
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
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawSoftbox(width * 0.28, height * 0.22, 130, 42, "#ffffff", 0.95);
    drawSoftbox(width * 0.78, height * 0.42, 90, 96, "#dfe6ec", 0.78);
    drawSoftbox(width * 0.14, height * 0.56, 86, 78, "#9da8b2", 0.52);
    drawSoftbox(width * 0.52, height * 0.24, 110, 34, "#eef4fa", 0.72);
    drawSoftbox(width * 0.5, height * 0.84, 150, 40, "#465058", 0.42);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
