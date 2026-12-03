"use client";

import { useEffect, useRef } from "react";
import type { SculptureEdition } from "@/editions/types";

interface MiniatureSculptureProps {
  edition: SculptureEdition;
}

interface ProjectedSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  zAvg: number;
  shade: number;
  specular: number;
  ringId: 0 | 1 | 2;
  width: number;
}

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const n = Number.parseInt(clean, 16);
  if (Number.isNaN(n)) return [190, 198, 204];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): string {
  const k = Math.min(1, Math.max(0, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * k);
  const g = Math.round(a[1] + (b[1] - a[1]) * k);
  const bl = Math.round(a[2] + (b[2] - a[2]) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Real-time Z-sorted 3D-projected miniature representation of the evolved twin rings
 * (plus the third inner sovereign ring on Anniversary editions).
 * Uses zero additional WebGL contexts while mirroring exact active edition colors,
 * roughness-controlled specular reflections, and interlocked over-under depth.
 */
export function MiniatureSculpture({ edition }: MiniatureSculptureProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 168;
    const height = 112;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const colA = parseRgb(edition.primaryMaterial.color);
    const colB = parseRgb(edition.secondaryMaterial.color);
    const sheenA = parseRgb(edition.primaryMaterial.attenuationOrSheenColor);
    const sheenB = parseRgb(edition.secondaryMaterial.attenuationOrSheenColor);
    const colInner = parseRgb(
      edition.innerRingMaterial?.color ??
        edition.primaryMaterial.attenuationOrSheenColor
    );
    const darkShadow: [number, number, number] = [16, 20, 25];
    const specPower = Math.max(3, 18 * (1 - edition.primaryMaterial.roughness));

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let calmer = motionQuery.matches;
    const onMotion = (e: MediaQueryListEvent) => {
      calmer = e.matches;
    };
    motionQuery.addEventListener("change", onMotion);

    const segments = 64;
    const ringSpecs: Array<{
      id: 0 | 1 | 2;
      rx: number;
      ry: number;
      zRot: number;
      xTilt: number;
      yTilt: number;
      strokeW: number;
    }> = [
      {
        id: 0,
        rx: 46,
        ry: 28,
        zRot: (-35.5 * Math.PI) / 180,
        xTilt: (22.5 * Math.PI) / 180,
        yTilt: (22.5 * Math.PI) / 180,
        strokeW: 7.4,
      },
      {
        id: 1,
        rx: 46,
        ry: 28,
        zRot: (35.5 * Math.PI) / 180,
        xTilt: (-22.5 * Math.PI) / 180,
        yTilt: (-22.5 * Math.PI) / 180,
        strokeW: 7.4,
      },
    ];

    if (edition.hasInnerSovereignRing) {
      ringSpecs.push({
        id: 2,
        rx: 21,
        ry: 21,
        zRot: 0,
        xTilt: (56 * Math.PI) / 180,
        yTilt: 0,
        strokeW: 3.1,
      });
    }

    let rafId: number | null = null;
    let t = 0;
    let lastNow = performance.now();

    const drawFrame = (now: number) => {
      rafId = requestAnimationFrame(drawFrame);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      t += dt * (calmer ? 0.35 : 0.85);

      ctx.clearRect(0, 0, width, height);

      const groupYaw = Math.sin(t * 0.65) * 0.42;
      const groupPitch = Math.cos(t * 0.5) * 0.18;
      const cyG = Math.cos(groupYaw);
      const syG = Math.sin(groupYaw);
      const cxG = Math.cos(groupPitch);
      const sxG = Math.sin(groupPitch);

      const projected: ProjectedSegment[] = [];
      const cx = width * 0.5;
      const cy = height * 0.5;
      const fov = 260;

      // Key light direction (normalized upper-left studio softbox)
      const lx = -0.48;
      const ly = -0.62;
      const lz = 0.62;

      for (const spec of ringSpecs) {
        const cosZ = Math.cos(spec.zRot);
        const sinZ = Math.sin(spec.zRot);
        const dynamicYTilt =
          spec.id === 2 ? t * 0.95 : spec.yTilt + Math.sin(t * 0.7) * 0.06 * (spec.id === 0 ? 1 : -1);
        const cosX = Math.cos(spec.xTilt);
        const sinX = Math.sin(spec.xTilt);
        const cosY = Math.cos(dynamicYTilt);
        const sinY = Math.sin(dynamicYTilt);

        const pts: Array<{ x: number; y: number; z: number; nx: number; ny: number; nz: number }> = [];

        for (let i = 0; i <= segments; i++) {
          const ang = (i / segments) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);

          // Rounded squircle matching main 3D geometry
          const lx0 = spec.rx * ca * (1 + 0.1 * sa * sa);
          const ly0 = spec.ry * sa * (1 + 0.1 * ca * ca);

          // In-plane rotation Z
          const rx1 = lx0 * cosZ - ly0 * sinZ;
          const ry1 = lx0 * sinZ + ly0 * cosZ;
          const rz1 = 0;

          // Ring local tilt X then Y
          const ry2 = ry1 * cosX - rz1 * sinX;
          const rz2 = ry1 * sinX + rz1 * cosX;
          const rx3 = rx1 * cosY + rz2 * sinY;
          const rz3 = -rx1 * sinY + rz2 * cosY;

          // Global miniature sculpture yaw & pitch
          const gx1 = rx3 * cyG + rz3 * syG;
          const gz1 = -rx3 * syG + rz3 * cyG;
          const gy2 = ry2 * cxG - gz1 * sxG;
          const gz2 = ry2 * sxG + gz1 * cxG;

          // Approximate outward normal for realistic directional metallic shading
          const nLen = Math.hypot(gx1, gy2, gz2 + 26) || 1;
          const nx = gx1 / nLen;
          const ny = gy2 / nLen;
          const nz = (gz2 + 26) / nLen;

          const persp = fov / (fov - gz2);
          pts.push({
            x: cx + gx1 * persp,
            y: cy + gy2 * persp,
            z: gz2,
            nx,
            ny,
            nz,
          });
        }

        for (let i = 0; i < segments; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const nx = (p1.nx + p2.nx) * 0.5;
          const ny = (p1.ny + p2.ny) * 0.5;
          const nz = (p1.nz + p2.nz) * 0.5;

          const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
          // Specular highlight along view-light half vector
          const hx = lx;
          const hy = ly;
          const hz = lz + 1;
          const hLen = Math.hypot(hx, hy, hz) || 1;
          const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
          const specAmt = Math.pow(ndh, specPower);

          projected.push({
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
            zAvg: (p1.z + p2.z) * 0.5,
            shade: 0.22 + ndl * 0.78,
            specular: specAmt,
            ringId: spec.id,
            width: spec.strokeW * (fov / (fov - (p1.z + p2.z) * 0.5)),
          });
        }
      }

      // Painter's Z-sort so interlocked front/back crossings occlude cleanly
      projected.sort((a, b) => a.zAvg - b.zAvg);

      ctx.lineCap = "round";
      for (let i = 0; i < projected.length; i++) {
        const s = projected[i];
        const baseRgb =
          s.ringId === 0 ? colA : s.ringId === 1 ? colB : colInner;
        const hiRgb =
          s.ringId === 0 ? sheenA : s.ringId === 1 ? sheenB : ([255, 255, 255] as [number, number, number]);

        // Ambient shadow darkening on receding arcs for sculptural depth
        const depthDim = Math.min(1, Math.max(0.45, (s.zAvg + 58) / 92));
        const litRgb: [number, number, number] = [
          darkShadow[0] + (baseRgb[0] - darkShadow[0]) * s.shade * depthDim,
          darkShadow[1] + (baseRgb[1] - darkShadow[1]) * s.shade * depthDim,
          darkShadow[2] + (baseRgb[2] - darkShadow[2]) * s.shade * depthDim,
        ];

        // Outer metallic body stroke
        ctx.strokeStyle = mixRgb(litRgb, hiRgb, s.specular * 0.72);
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();

        // Crisp bevel highlight ridge
        if (s.specular > 0.25) {
          ctx.strokeStyle = mixRgb(hiRgb, [255, 255, 255], 0.45);
          ctx.lineWidth = Math.max(0.9, s.width * 0.22);
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    rafId = requestAnimationFrame(drawFrame);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      motionQuery.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [edition]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 168, height: 112 }}
      className="block mx-auto select-none pointer-events-none"
      aria-hidden="true"
    />
  );
}
