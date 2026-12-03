"use client";

import {
  projectSculptureOrthographic,
  type ProjectedOrthographicScene,
} from "@/lib/sculpture-geometry";
import type { BlueprintFocusedRing } from "@/components/blueprint/BlueprintRingCanvas";

// Precompute exact deterministic orthographic CAD projections directly from the
// unified 3D sculpture (`src/lib/sculpture-geometry.ts`) so Front, Side, Top,
// and Motion diagrams match both the Hero 3D PBR sculpture and Blueprint 3D canvas 1:1.
const ORTHO_SCALE_PX_PER_MM = 0.445; // 240 mm = 106.8 px, 200 mm = 89.0 px, 90 mm = 40.05 px
const FRONT_PROJECTION = projectSculptureOrthographic(
  "front",
  98,
  86,
  ORTHO_SCALE_PX_PER_MM,
  72
);
const SIDE_PROJECTION = projectSculptureOrthographic(
  "side",
  44,
  86,
  ORTHO_SCALE_PX_PER_MM,
  72
);
const TOP_PROJECTION = projectSculptureOrthographic(
  "top",
  67,
  86,
  ORTHO_SCALE_PX_PER_MM,
  72
);
const MOTION_PROJECTION = projectSculptureOrthographic(
  "front",
  90,
  72,
  0.39,
  64
);

const r1 = (n: number) => Math.round(n * 10) / 10;

interface BatchedRibbonRun {
  ring: "nhic" | "zed";
  avgWidth: number;
  centerD: string;
  outerD: string;
  innerD: string;
}

/**
 * Collapses consecutive depth-sorted segments of the same ring into compact
 * continuous SVG path runs — preserving exact 3D Hopf over/under occlusion
 * while keeping the rendered SVG DOM tiny, smooth, and zero-lag.
 */
function batchProjectedRuns(
  projection: ProjectedOrthographicScene
): BatchedRibbonRun[] {
  const runs: BatchedRibbonRun[] = [];
  let current: {
    ring: "nhic" | "zed";
    widthSum: number;
    count: number;
    centerParts: string[];
    outerParts: string[];
    innerParts: string[];
    lastCx: number;
    lastCy: number;
    lastOx: number;
    lastOy: number;
    lastIx: number;
    lastIy: number;
  } | null = null;

  const flush = () => {
    if (!current) return;
    runs.push({
      ring: current.ring,
      avgWidth: r1(current.widthSum / Math.max(1, current.count)),
      centerD: current.centerParts.join(" "),
      outerD: current.outerParts.join(" "),
      innerD: current.innerParts.join(" "),
    });
    current = null;
  };

  for (const seg of projection.segments) {
    const hw = seg.apparentWidth * 0.5;
    const cx1 = r1(seg.x1);
    const cy1 = r1(seg.y1);
    const cx2 = r1(seg.x2);
    const cy2 = r1(seg.y2);
    const ox1 = r1(seg.x1 + seg.nx * hw);
    const oy1 = r1(seg.y1 + seg.ny * hw);
    const ox2 = r1(seg.x2 + seg.nx * hw);
    const oy2 = r1(seg.y2 + seg.ny * hw);
    const ix1 = r1(seg.x1 - seg.nx * hw);
    const iy1 = r1(seg.y1 - seg.ny * hw);
    const ix2 = r1(seg.x2 - seg.nx * hw);
    const iy2 = r1(seg.y2 - seg.ny * hw);

    if (!current || current.ring !== seg.ring) {
      flush();
      current = {
        ring: seg.ring,
        widthSum: seg.apparentWidth,
        count: 1,
        centerParts: [`M${cx1} ${cy1}L${cx2} ${cy2}`],
        outerParts: [`M${ox1} ${oy1}L${ox2} ${oy2}`],
        innerParts: [`M${ix1} ${iy1}L${ix2} ${iy2}`],
        lastCx: cx2,
        lastCy: cy2,
        lastOx: ox2,
        lastOy: oy2,
        lastIx: ix2,
        lastIy: iy2,
      };
    } else {
      current.widthSum += seg.apparentWidth;
      current.count += 1;
      const contC =
        Math.abs(cx1 - current.lastCx) <= 0.2 &&
        Math.abs(cy1 - current.lastCy) <= 0.2;
      const contO =
        Math.abs(ox1 - current.lastOx) <= 0.4 &&
        Math.abs(oy1 - current.lastOy) <= 0.4;
      const contI =
        Math.abs(ix1 - current.lastIx) <= 0.4 &&
        Math.abs(iy1 - current.lastIy) <= 0.4;

      current.centerParts.push(contC ? `L${cx2} ${cy2}` : `M${cx1} ${cy1}L${cx2} ${cy2}`);
      current.outerParts.push(contO ? `L${ox2} ${oy2}` : `M${ox1} ${oy1}L${ox2} ${oy2}`);
      current.innerParts.push(contI ? `L${ix2} ${iy2}` : `M${ix1} ${iy1}L${ix2} ${iy2}`);
      current.lastCx = cx2;
      current.lastCy = cy2;
      current.lastOx = ox2;
      current.lastOy = oy2;
      current.lastIx = ix2;
      current.lastIy = iy2;
    }
  }
  flush();
  return runs;
}

const FRONT_RUNS = batchProjectedRuns(FRONT_PROJECTION);
const SIDE_RUNS = batchProjectedRuns(SIDE_PROJECTION);
const TOP_RUNS = batchProjectedRuns(TOP_PROJECTION);
const MOTION_RUNS = batchProjectedRuns(MOTION_PROJECTION);

/**
 * Renders depth-sorted 3D orthographic ring path runs as a luminous CAD wireframe
 * with accurate over/under Hopf-interlock occlusion and dual silhouette rim lines.
 */
function ProjectedWireframeGroup({
  runs,
  filterId,
  focusedRing = null,
  theme = "dark",
}: {
  runs: BatchedRibbonRun[];
  filterId: string;
  focusedRing?: BlueprintFocusedRing;
  theme?: "dark" | "light";
}) {
  const isLight = theme === "light";
  return (
    <g filter={isLight ? undefined : `url(#${filterId})`}>
      {runs.map((run, idx) => {
        const isInner = run.ring === "nhic";
        const isDimmed = focusedRing !== null && focusedRing !== run.ring;
        const isHighlighted = focusedRing === run.ring;
        return (
          <g
            key={idx}
            style={{
              opacity: isDimmed ? 0.32 : 1,
              transition: "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <path
              d={run.centerD}
              fill="none"
              stroke={isLight ? "#EEF3F9" : "#051635"}
              strokeWidth={Math.max(1.2, r1(run.avgWidth * 0.86))}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={isLight ? "0.88" : "0.62"}
            />
            <path
              d={run.centerD}
              fill="none"
              stroke={
                isLight
                  ? isInner
                    ? "#356EC2"
                    : "#2458A8"
                  : isInner
                    ? "#88C8FF"
                    : "#6FB6FF"
              }
              strokeWidth={run.avgWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={
                isLight
                  ? isHighlighted
                    ? "0.28"
                    : "0.17"
                  : isHighlighted
                    ? isInner
                      ? "0.42"
                      : "0.38"
                    : isInner
                      ? "0.28"
                      : "0.24"
              }
            />
            <path
              d={run.outerD}
              fill="none"
              stroke={
                isLight
                  ? isHighlighted
                    ? "#092149"
                    : isInner
                      ? "#123770"
                      : "#1A4990"
                  : isHighlighted
                    ? "#FFFFFF"
                    : isInner
                      ? "#F0F8FF"
                      : "#DFF0FF"
              }
              strokeWidth={
                isHighlighted
                  ? isInner
                    ? "1.15"
                    : "1.28"
                  : isInner
                    ? "0.95"
                    : "1.08"
              }
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={isHighlighted ? "1" : "0.92"}
            />
            <path
              d={run.innerD}
              fill="none"
              stroke={isLight ? "#3E72BC" : "#8DC6FF"}
              strokeWidth={isInner ? "0.72" : "0.8"}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={isHighlighted ? "0.94" : "0.78"}
            />
          </g>
        );
      })}
    </g>
  );
}

interface MiniRingBlueprintIconProps {
  variant: "outer" | "inner";
  isActive?: boolean;
  theme?: "dark" | "light";
}

/**
 * Miniature glowing wireframe ring emblem used inside the right-hand
 * CONCEPT / DESIGN INTENT panel for OUTER RING — ZED and INNER RING — NHIC.
 */
export function MiniRingBlueprintIcon({
  variant,
  isActive = false,
  theme = "dark",
}: MiniRingBlueprintIconProps) {
  const isOuter = variant === "outer";
  const isLight = theme === "light";
  const rx = isOuter ? 22 : 17;
  const ry = isOuter ? 14 : 11;
  const bandStroke = isOuter ? 4.8 : 3.2;

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter
          id={`bpMiniGlow-${variant}`}
          x="-40%"
          y="-40%"
          width="180%"
          height="180%"
        >
          <feGaussianBlur stdDeviation={isActive ? "3.2" : "2.1"} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient
          id={`bpMiniGrad-${variant}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor={isLight ? "#103266" : "#F0F8FF"} />
          <stop offset="50%" stopColor={isLight ? "#2E69BD" : "#8CC6FF"} />
          <stop offset="100%" stopColor={isLight ? "#18468B" : "#D6ECFF"} />
        </linearGradient>
      </defs>

      <g transform="rotate(-44 32 32)">
        {!isLight ? (
          <ellipse
            cx="32"
            cy="32"
            rx={rx}
            ry={ry}
            fill="none"
            stroke="#6CB4FF"
            strokeWidth={bandStroke + 2.4}
            strokeOpacity={isActive ? 0.36 : 0.2}
            filter={`url(#bpMiniGlow-${variant})`}
          />
        ) : null}
        <ellipse
          cx="32"
          cy="32"
          rx={rx}
          ry={ry}
          fill="none"
          stroke={`url(#bpMiniGrad-${variant})`}
          strokeWidth={bandStroke}
          strokeOpacity={isLight ? (isActive ? 0.28 : 0.16) : isActive ? 0.45 : 0.28}
        />
        <ellipse
          cx="32"
          cy="32"
          rx={rx + bandStroke * 0.48}
          ry={ry + bandStroke * 0.48}
          fill="none"
          stroke={isLight ? "#123872" : "#E6F4FF"}
          strokeWidth="1.05"
          strokeOpacity={isActive ? 0.98 : 0.85}
        />
        <ellipse
          cx="32"
          cy="32"
          rx={rx - bandStroke * 0.48}
          ry={ry - bandStroke * 0.48}
          fill="none"
          stroke={isLight ? "#366AB5" : "#98CCFF"}
          strokeWidth="0.85"
          strokeOpacity={isActive ? 0.88 : 0.65}
        />
      </g>
    </svg>
  );
}

export interface BlueprintDiagramProps {
  isOpen?: boolean;
  focusedRing?: BlueprintFocusedRing;
  theme?: "dark" | "light";
}

/**
 * Orthographic Projections Module (Front View, Side View, Top View)
 * mathematically projected from the exact 3D shared CAD model with true-scale
 * extension lines locked to the projected tangents (Ø 240 mm × 200 mm × 90 mm),
 * choreographed entrance cascade, and restrained sequential inspection gleam.
 */
export function OrthographicViewsDiagram({
  isOpen = true,
  focusedRing = null,
  theme = "dark",
}: BlueprintDiagramProps = {}) {
  const isLight = theme === "light";
  const extLine = isLight ? "#4B7AB9" : "#75A9DF";
  const dimLine = isLight ? "#2A5DA6" : "#9BC8F5";
  const dimText = isLight ? "#15386B" : "#C7E2FC";
  const viewLabel = isLight ? "#274E87" : "#A6C8EB";
  const crosshair = isLight ? "#4E7EC0" : "#6FA6E0";

  const f = {
    minX: r1(FRONT_PROJECTION.bounds.minX),
    maxX: r1(FRONT_PROJECTION.bounds.maxX),
    minY: r1(FRONT_PROJECTION.bounds.minY),
    maxY: r1(FRONT_PROJECTION.bounds.maxY),
  };
  const s = {
    minX: r1(SIDE_PROJECTION.bounds.minX),
    maxX: r1(SIDE_PROJECTION.bounds.maxX),
    minY: r1(SIDE_PROJECTION.bounds.minY),
    maxY: r1(SIDE_PROJECTION.bounds.maxY),
  };
  const t = {
    minX: r1(TOP_PROJECTION.bounds.minX),
    maxX: r1(TOP_PROJECTION.bounds.maxX),
    minY: r1(TOP_PROJECTION.bounds.minY),
    maxY: r1(TOP_PROJECTION.bounds.maxY),
  };

  const viewReveal = (delayMs: number): React.CSSProperties => ({
    transitionProperty: "opacity, transform",
    transitionDuration: isOpen ? "720ms" : "260ms",
    transitionDelay: isOpen ? `${delayMs}ms` : "0ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    opacity: isOpen ? 1 : 0,
    transform: isOpen ? "translate3d(0, 0, 0)" : "translate3d(0, 12px, 0)",
  });

  return (
    <div className="w-full">
      <svg
        viewBox="0 0 430 162"
        className="w-full h-auto max-h-[126px] xl:max-h-[144px] overflow-visible"
        role="img"
        aria-label="Orthographic engineering projections: Front View (240mm by 200mm), Side View (90mm depth), and Top View (240mm width)"
      >
        <defs>
          <filter id="bpOrthoGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.0" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <marker
            id="bpArrowStart"
            viewBox="0 0 8 8"
            refX="1"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 7 1.5 L 1 4 L 7 6.5" fill="none" stroke={dimLine} strokeWidth="1" />
          </marker>
          <marker
            id="bpArrowEnd"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 1 1.5 L 7 4 L 1 6.5" fill="none" stroke={dimLine} strokeWidth="1" />
          </marker>
        </defs>

        {/* ================= 1. FRONT VIEW (Ø 240 mm × 200 mm) ================= */}
        <g transform="translate(0, 0)">
          <g style={viewReveal(410)}>
            <g className={focusedRing ? undefined : "bp-ortho-view-1"}>
              <line x1={f.minX} y1="22" x2={f.minX} y2={f.minY + 10} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line x1={f.maxX} y1="22" x2={f.maxX} y2={f.minY + 10} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line
                x1={f.minX + 2}
                y1="26"
                x2={f.maxX - 2}
                y2="26"
                stroke={dimLine}
                strokeWidth="0.75"
                markerStart="url(#bpArrowStart)"
                markerEnd="url(#bpArrowEnd)"
              />
              <text
                x={(f.minX + f.maxX) * 0.5}
                y="18"
                textAnchor="middle"
                fill={dimText}
                fontSize="8.5"
                letterSpacing="0.06em"
                fontWeight="300"
              >
                Ø 240 mm
              </text>

              <line x1="18" y1={f.minY} x2={f.minX + 6} y2={f.minY} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line x1="18" y1={f.maxY} x2={f.minX + 6} y2={f.maxY} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line
                x1="22"
                y1={f.minY + 2}
                x2="22"
                y2={f.maxY - 2}
                stroke={dimLine}
                strokeWidth="0.75"
                markerStart="url(#bpArrowStart)"
                markerEnd="url(#bpArrowEnd)"
              />
              <text
                x="13"
                y={(f.minY + f.maxY) * 0.5}
                textAnchor="middle"
                fill={dimText}
                fontSize="8.2"
                letterSpacing="0.06em"
                fontWeight="300"
                transform={`rotate(-90 13 ${(f.minY + f.maxY) * 0.5})`}
              >
                200 mm
              </text>

              <line x1="36" y1="86" x2="160" y2="86" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
              <line x1="98" y1="36" x2="98" y2="136" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

              <ProjectedWireframeGroup
                runs={FRONT_RUNS}
                filterId="bpOrthoGlow"
                focusedRing={focusedRing}
                theme={theme}
              />

              <text
                x="98"
                y="153"
                textAnchor="middle"
                fill={viewLabel}
                fontSize="8.5"
                letterSpacing="0.22em"
                fontWeight="400"
              >
                FRONT VIEW
              </text>
            </g>
          </g>
        </g>

        {/* ================= 2. SIDE VIEW (90 mm) ================= */}
        <g transform="translate(184, 0)">
          <g style={viewReveal(520)}>
            <g className={focusedRing ? undefined : "bp-ortho-view-2"}>
              <line x1={s.minX} y1="22" x2={s.minX} y2={s.minY + 12} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line x1={s.maxX} y1="22" x2={s.maxX} y2={s.minY + 12} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line
                x1={s.minX + 2}
                y1="26"
                x2={s.maxX - 2}
                y2="26"
                stroke={dimLine}
                strokeWidth="0.75"
                markerStart="url(#bpArrowStart)"
                markerEnd="url(#bpArrowEnd)"
              />
              <text
                x={(s.minX + s.maxX) * 0.5}
                y="18"
                textAnchor="middle"
                fill={dimText}
                fontSize="8.5"
                letterSpacing="0.06em"
                fontWeight="300"
              >
                90 mm
              </text>

              <line x1="12" y1="86" x2="76" y2="86" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
              <line x1="44" y1="36" x2="44" y2="136" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

              <ProjectedWireframeGroup
                runs={SIDE_RUNS}
                filterId="bpOrthoGlow"
                focusedRing={focusedRing}
                theme={theme}
              />

              <text
                x="44"
                y="153"
                textAnchor="middle"
                fill={viewLabel}
                fontSize="8.5"
                letterSpacing="0.22em"
                fontWeight="400"
              >
                SIDE VIEW
              </text>
            </g>
          </g>
        </g>

        {/* ================= 3. TOP VIEW (Ø 240 mm) ================= */}
        <g transform="translate(294, 0)">
          <g style={viewReveal(630)}>
            <g className={focusedRing ? undefined : "bp-ortho-view-3"}>
              <line x1={t.minX} y1="22" x2={t.minX} y2={t.minY + 8} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line x1={t.maxX} y1="22" x2={t.maxX} y2={t.minY + 8} stroke={extLine} strokeWidth="0.6" strokeOpacity="0.55" />
              <line
                x1={t.minX + 2}
                y1="26"
                x2={t.maxX - 2}
                y2="26"
                stroke={dimLine}
                strokeWidth="0.75"
                markerStart="url(#bpArrowStart)"
                markerEnd="url(#bpArrowEnd)"
              />
              <text
                x={(t.minX + t.maxX) * 0.5}
                y="18"
                textAnchor="middle"
                fill={dimText}
                fontSize="8.5"
                letterSpacing="0.06em"
                fontWeight="300"
              >
                Ø 240 mm
              </text>

              <line x1="4" y1="86" x2="130" y2="86" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
              <line x1="67" y1="54" x2="67" y2="118" stroke={crosshair} strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

              <ProjectedWireframeGroup
                runs={TOP_RUNS}
                filterId="bpOrthoGlow"
                focusedRing={focusedRing}
                theme={theme}
              />

              <text
                x="67"
                y="153"
                textAnchor="middle"
                fill={viewLabel}
                fontSize="8.5"
                letterSpacing="0.22em"
                fontWeight="400"
              >
                TOP VIEW
              </text>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}

/**
 * Motion Diagram Module illustrating counter-rotating interlocking dual orbits:
 * Outer Ring (ZED) gliding clockwise paired with Inner Ring (NHIC) orbiting
 * counter-clockwise along ZED's ring track, using fixed exact projected 3D CAD
 * geometry with opposing silky luminous tracer pulses and staggered pillar cadence.
 */
export function MotionFlowDiagram({
  focusedRing = null,
  theme = "dark",
}: BlueprintDiagramProps = {}) {
  const isLight = theme === "light";
  const pillarPrefix = isLight ? "bp-pillar-light" : "bp-pillar";
  const outerFlowOpacity = focusedRing === "nhic" ? 0.32 : 1;
  const innerFlowOpacity = focusedRing === "zed" ? 0.32 : 1;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 180 144"
        className="w-full max-w-[146px] xl:max-w-[166px] h-auto overflow-visible"
        role="img"
        aria-label="Motion diagram illustrating opposing orbits: outer ring ZED turning clockwise while inner ring NHIC orbits counter-clockwise around ZED"
      >
        <defs>
          <filter id="bpMotionGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="bpTracerGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <marker
            id="bpFlowArrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 1 2 L 8 5 L 1 8 Z" fill={isLight ? "#174282" : "#D8EEFF"} />
          </marker>
          <marker
            id="bpFlowArrowInner"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 1 2 L 8 5 L 1 8 Z" fill={isLight ? "#2E69B8" : "#99D2FF"} />
          </marker>
        </defs>

        {/* Outer Clockwise Orbit Track (ZED) */}
        <g
          style={{
            opacity: outerFlowOpacity,
            transition: "opacity 320ms ease",
          }}
        >
          <circle
            cx="90"
            cy="72"
            r="60"
            fill="none"
            stroke={isLight ? "#4472B0" : "#72A9E0"}
            strokeWidth="0.65"
            strokeDasharray="2.5 3.5"
            strokeOpacity="0.46"
            className="bp-orbit-ring-drift"
          />

          <path
            d="M 102 14 A 58 58 0 0 1 138 35"
            fill="none"
            stroke={isLight ? "#2A5EA8" : "#A5D2FF"}
            strokeWidth="1.1"
            strokeOpacity="0.66"
            markerEnd="url(#bpFlowArrow)"
          />
          <path
            d="M 102 14 A 58 58 0 0 1 138 35"
            fill="none"
            stroke={isLight ? "#0C2C5E" : "#F4FAFF"}
            strokeWidth="1.55"
            strokeLinecap="round"
            filter={isLight ? undefined : "url(#bpTracerGlow)"}
            className="bp-flow-tracer-1"
          />
          <path
            d="M 74 128 A 58 58 0 0 1 38 103"
            fill="none"
            stroke={isLight ? "#2A5EA8" : "#A5D2FF"}
            strokeWidth="1.1"
            strokeOpacity="0.66"
            markerEnd="url(#bpFlowArrow)"
          />
          <path
            d="M 74 128 A 58 58 0 0 1 38 103"
            fill="none"
            stroke={isLight ? "#0C2C5E" : "#F4FAFF"}
            strokeWidth="1.55"
            strokeLinecap="round"
            filter={isLight ? undefined : "url(#bpTracerGlow)"}
            className="bp-flow-tracer-2"
          />
        </g>

        {/* Inner Counter-Clockwise Orbit Track (NHIC orbiting around ZED) */}
        <g
          style={{
            opacity: innerFlowOpacity,
            transition: "opacity 320ms ease",
          }}
        >
          <circle
            cx="90"
            cy="72"
            r="46"
            fill="none"
            stroke={isLight ? "#3B72BD" : "#89C5FA"}
            strokeWidth="0.6"
            strokeDasharray="2 3.5"
            strokeOpacity="0.44"
            className="bp-orbit-ring-drift-ccw"
          />

          <path
            d="M 80.4 27.0 A 46 46 0 0 0 51.0 47.6"
            fill="none"
            stroke={isLight ? "#326EC0" : "#8CC9FF"}
            strokeWidth="1.05"
            strokeOpacity="0.72"
            markerEnd="url(#bpFlowArrowInner)"
          />
          <path
            d="M 80.4 27.0 A 46 46 0 0 0 51.0 47.6"
            fill="none"
            stroke={isLight ? "#14438A" : "#E8F6FF"}
            strokeWidth="1.4"
            strokeLinecap="round"
            filter={isLight ? undefined : "url(#bpTracerGlow)"}
            className="bp-flow-tracer-ccw-1"
          />
          <path
            d="M 99.6 117.0 A 46 46 0 0 0 129.0 96.4"
            fill="none"
            stroke={isLight ? "#326EC0" : "#8CC9FF"}
            strokeWidth="1.05"
            strokeOpacity="0.72"
            markerEnd="url(#bpFlowArrowInner)"
          />
          <path
            d="M 99.6 117.0 A 46 46 0 0 0 129.0 96.4"
            fill="none"
            stroke={isLight ? "#14438A" : "#E8F6FF"}
            strokeWidth="1.4"
            strokeLinecap="round"
            filter={isLight ? undefined : "url(#bpTracerGlow)"}
            className="bp-flow-tracer-ccw-2"
          />
        </g>

        <ProjectedWireframeGroup
          runs={MOTION_RUNS}
          filterId="bpMotionGlow"
          focusedRing={focusedRing}
          theme={theme}
        />
      </svg>

      <div className="mt-1.5 text-center">
        <p
          className="text-[10px] font-normal uppercase tracking-[0.22em]"
          style={{ color: isLight ? "#102F5C" : "#CFE6FF" }}
        >
          Counter-Orbit Flow
        </p>
        <p
          className="mt-1 text-[8.5px] font-light uppercase tracking-[0.18em]"
          style={{ color: isLight ? "#365C92" : "#7DA6D4" }}
        >
          <span className={`${pillarPrefix}-1`}>Lead</span>
          <span className="mx-1.5 opacity-55">&middot;</span>
          <span className={`${pillarPrefix}-2`}>Protect</span>
          <span className="mx-1.5 opacity-55">&middot;</span>
          <span className={`${pillarPrefix}-3`}>Grow</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Isometric Cutaway Cross-Section Detail (Section A-A)
 * depicting the exact smooth rounded-oblong architectural ring profiles
 * (ZED Outer Frame: 18 mm × 8 mm; NHIC Inner Core: 11.25 mm × 5 mm, exact 8:5 ratio)
 * with tangential curved walls, silky satin light sheen, and focus syncing.
 */
export function CrossSectionDetailDiagram({
  isOpen = true,
  focusedRing = null,
  theme = "dark",
}: BlueprintDiagramProps = {}) {
  const isLight = theme === "light";
  const outerOpacity = focusedRing === "nhic" ? 0.34 : 1;
  const innerOpacity = focusedRing === "zed" ? 0.34 : 1;

  const topContour = isLight ? "#18468B" : "#AED7FF";
  const botContour = isLight ? "#2E63AE" : "#8AC2FC";
  const meridianA = isLight ? "#4478BF" : "#9FD0FF";
  const meridianB = isLight ? "#366AB5" : "#85BDF8";
  const sheenColor = isLight ? "#0B2958" : "#F5FAFF";
  const cutFill = isLight ? "#DCE8F6" : "#071B3E";
  const cutStroke = isLight ? "#0F3268" : "#EFF8FF";
  const cutStrokeActive = isLight ? "#071E42" : "#FFFFFF";
  const hatchStroke = isLight ? "#2B5FA6" : "#B7DCFF";
  const tickLine = isLight ? "#4B79B6" : "#7EB1E6";
  const caliperLine = isLight ? "#1D4D91" : "#B6DAFF";
  const caliperDot = isLight ? "#103266" : "#DDF0FF";
  const dimText = isLight ? "#102F5C" : "#D4EAFE";
  const subLabel = isLight ? "#3E669E" : "#7CA9D8";

  return (
    <div className="flex flex-col items-center w-full">
      <svg
        viewBox="0 0 236 144"
        className="w-full max-w-[198px] xl:max-w-[222px] h-auto overflow-visible"
        role="img"
        aria-label="Cross-section profile detail Section A-A: ZED Outer Frame smooth oblong thickness 8 millimeters, NHIC Inner Core smooth oblong thickness 5 millimeters"
      >
        <defs>
          <filter id="bpSectionGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern
            id="bpCadHatch"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="5" stroke={hatchStroke} strokeWidth="0.85" strokeOpacity="0.72" />
          </pattern>
          <linearGradient id="bpBodyFade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={isLight ? "#265EA8" : "#5AA4FF"} stopOpacity="0.02" />
            <stop offset="52%" stopColor={isLight ? "#265EA8" : "#6FB4FF"} stopOpacity={isLight ? "0.14" : "0.22"} />
            <stop offset="100%" stopColor={isLight ? "#18468B" : "#9ED2FF"} stopOpacity={isLight ? "0.22" : "0.34"} />
          </linearGradient>
        </defs>

        {/* ================= UPPER SECTION: ZED OUTER FRAME (18 × 8 mm SMOOTH OBLONG) ================= */}
        <g
          style={{
            transitionProperty: "opacity, transform",
            transitionDuration: isOpen ? "740ms" : "260ms",
            transitionDelay: isOpen ? "560ms" : "0ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            opacity: isOpen ? outerOpacity : 0,
            transform: isOpen ? "translate3d(0, 0, 0)" : "translate3d(-10px, 6px, 0)",
          }}
        >
          <g filter={isLight ? undefined : "url(#bpSectionGlow)"}>
            <path
              d="M 14 40 Q 70 25 124.7 34.1 L 107.3 57.9 Q 58 49 14 63 Z"
              fill="url(#bpBodyFade)"
              stroke="none"
            />
            <path
              d="M 14 40 Q 70 25 124.7 34.1"
              fill="none"
              stroke={topContour}
              strokeWidth="1.0"
              strokeOpacity="0.88"
            />
            <path
              d="M 14 40 Q 70 25 124.7 34.1"
              fill="none"
              stroke={sheenColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="bp-section-sheen-outer"
            />
            <path
              d="M 14 63 Q 58 49 107.3 57.9"
              fill="none"
              stroke={botContour}
              strokeWidth="0.95"
              strokeOpacity="0.78"
            />
            <path
              d="M 18 48 Q 66 35 104 44"
              fill="none"
              stroke={meridianA}
              strokeWidth="0.55"
              strokeOpacity="0.46"
            />
            <path
              d="M 16 55 Q 60 43 97.5 53.5"
              fill="none"
              stroke={meridianB}
              strokeWidth="0.65"
              strokeOpacity="0.58"
            />
            <ellipse
              cx="116"
              cy="46"
              rx="20"
              ry="10"
              transform="rotate(-22 116 46)"
              fill={cutFill}
              fillOpacity={isLight ? "0.9" : "0.72"}
            />
            <ellipse
              cx="116"
              cy="46"
              rx="20"
              ry="10"
              transform="rotate(-22 116 46)"
              fill="url(#bpCadHatch)"
              stroke={focusedRing === "zed" ? cutStrokeActive : cutStroke}
              strokeWidth={focusedRing === "zed" ? "1.45" : "1.25"}
            />
          </g>

          <g className="bp-caliper-outer">
            <line x1="138" y1="34.1" x2="154" y2="34.1" stroke={tickLine} strokeWidth="0.65" strokeOpacity="0.7" />
            <line x1="138" y1="57.9" x2="154" y2="57.9" stroke={tickLine} strokeWidth="0.65" strokeOpacity="0.7" />
            <line x1="148" y1="35.1" x2="148" y2="56.9" stroke={caliperLine} strokeWidth="0.85" />
            <circle cx="148" cy="35.1" r="1.2" fill={caliperDot} />
            <circle cx="148" cy="56.9" r="1.2" fill={caliperDot} />
          </g>
          <text
            x="160"
            y="44"
            fill={dimText}
            fontSize="9.5"
            letterSpacing="0.06em"
            fontWeight="300"
          >
            t = 8 mm
          </text>
          <text
            x="160"
            y="55"
            fill={subLabel}
            fontSize="6.4"
            letterSpacing="0.14em"
            fontWeight="400"
          >
            ZED · OUTER FRAME
          </text>
        </g>

        {/* ================= LOWER SECTION: NHIC INNER CORE (11.25 × 5 mm SMOOTH OBLONG, EXACT 5:8 RATIO) ================= */}
        <g
          style={{
            transitionProperty: "opacity, transform",
            transitionDuration: isOpen ? "740ms" : "260ms",
            transitionDelay: isOpen ? "690ms" : "0ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            opacity: isOpen ? innerOpacity : 0,
            transform: isOpen ? "translate3d(0, 0, 0)" : "translate3d(-10px, 6px, 0)",
          }}
        >
          <g filter={isLight ? undefined : "url(#bpSectionGlow)"}>
            <path
              d="M 28 103 Q 76 92 121.4 98.6 L 110.6 113.4 Q 68 107 28 117 Z"
              fill="url(#bpBodyFade)"
              stroke="none"
            />
            <path
              d="M 28 103 Q 76 92 121.4 98.6"
              fill="none"
              stroke={topContour}
              strokeWidth="0.95"
              strokeOpacity="0.85"
            />
            <path
              d="M 28 103 Q 76 92 121.4 98.6"
              fill="none"
              stroke={sheenColor}
              strokeWidth="1.45"
              strokeLinecap="round"
              className="bp-section-sheen-inner"
            />
            <path
              d="M 28 117 Q 68 107 110.6 113.4"
              fill="none"
              stroke={botContour}
              strokeWidth="0.9"
              strokeOpacity="0.74"
            />
            <path
              d="M 30 110 Q 72 100 104.4 110.7"
              fill="none"
              stroke={meridianB}
              strokeWidth="0.6"
              strokeOpacity="0.54"
            />
            <ellipse
              cx="116"
              cy="106"
              rx="12.5"
              ry="6.25"
              transform="rotate(-22 116 106)"
              fill={cutFill}
              fillOpacity={isLight ? "0.9" : "0.72"}
            />
            <ellipse
              cx="116"
              cy="106"
              rx="12.5"
              ry="6.25"
              transform="rotate(-22 116 106)"
              fill="url(#bpCadHatch)"
              stroke={focusedRing === "nhic" ? cutStrokeActive : cutStroke}
              strokeWidth={focusedRing === "nhic" ? "1.4" : "1.2"}
            />
          </g>

          <g className="bp-caliper-inner">
            <line x1="136" y1="98.6" x2="154" y2="98.6" stroke={tickLine} strokeWidth="0.65" strokeOpacity="0.7" />
            <line x1="136" y1="113.4" x2="154" y2="113.4" stroke={tickLine} strokeWidth="0.65" strokeOpacity="0.7" />
            <line x1="148" y1="99.6" x2="148" y2="112.4" stroke={caliperLine} strokeWidth="0.85" />
            <circle cx="148" cy="99.6" r="1.2" fill={caliperDot} />
            <circle cx="148" cy="112.4" r="1.2" fill={caliperDot} />
          </g>
          <text
            x="160"
            y="104"
            fill={dimText}
            fontSize="9.5"
            letterSpacing="0.06em"
            fontWeight="300"
          >
            t = 5 mm
          </text>
          <text
            x="160"
            y="115"
            fill={subLabel}
            fontSize="6.4"
            letterSpacing="0.14em"
            fontWeight="400"
          >
            NHIC · INNER CORE
          </text>
        </g>
      </svg>

      <p
        className="mt-1.5 text-[9px] font-normal uppercase tracking-[0.22em]"
        style={{ color: isLight ? "#2A5187" : "#9DC3E8" }}
      >
        Ring Profile (Section A-A)
      </p>
    </div>
  );
}

/**
 * Crisp footer emblem mirroring the double-intertwined rings insignia from the blueprint footer.
 */
export function BlueprintEmblemMark({
  theme = "dark",
}: {
  theme?: "dark" | "light";
} = {}) {
  return (
    <svg
      viewBox="0 0 42 24"
      className="w-9 h-5 shrink-0"
      style={{ color: theme === "light" ? "#1E4B8E" : "#B4D8FF" }}
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="12"
        r="8.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.85"
      />
      <circle
        cx="26"
        cy="12"
        r="6.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.0"
        strokeOpacity="0.85"
      />
    </svg>
  );
}
