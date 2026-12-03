"use client";

import { CaretUp, Moon, Sun } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BlueprintEmblemMark,
  CrossSectionDetailDiagram,
  MiniRingBlueprintIcon,
  MotionFlowDiagram,
  OrthographicViewsDiagram,
} from "@/components/blueprint/BlueprintDiagrams";
import type { BlueprintFocusedRing } from "@/components/blueprint/BlueprintRingCanvas";

const BlueprintRingCanvas = dynamic(
  () =>
    import("@/components/blueprint/BlueprintRingCanvas").then(
      (mod) => mod.BlueprintRingCanvas
    ),
  { ssr: false }
);

interface KeySpecificationRow {
  label: string;
  value: string;
  ring?: "zed" | "nhic";
}

const KEY_SPECIFICATIONS: KeySpecificationRow[] = [
  { label: "Outer Ring (ZED)", value: "Ø 240 mm · CW", ring: "zed" },
  { label: "Inner Ring (NHIC)", value: "Ø 180 mm · CCW", ring: "nhic" },
  { label: "Section Thickness", value: "8 mm / 5 mm" },
  { label: "Material (Concept)", value: "Brushed Metal / Anodized Alloy" },
  { label: "Finish", value: "Satin / High Polish" },
];

export interface SculptureBlueprintSectionProps {
  /** Controls the silky full-screen slide-up presentation (zero manual page scrolling). */
  isOpen: boolean;
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
  /** Smoothly glides the Blueprint sheet back down to reveal the Hero 3D Two-Ring Sculpture. */
  onBackToRings: () => void;
}

/**
 * Functional Blueprint-Inspired Concept Section — "The Intertwined Rings"
 * ----------------------------------------------------------------------------
 * Full-screen architectural CAD concept sheet presented via a silky GPU-composited
 * slide transition triggered strictly by the Concept / Back controls
 * (supports both Deep Navy Blueprint Dark Mode and Porcelain Whiteprint Light Mode).
 */
export function SculptureBlueprintSection({
  isOpen,
  theme = "dark",
  onToggleTheme,
  onBackToRings,
}: SculptureBlueprintSectionProps) {
  const isLight = theme === "light";
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const outerLeaderRef = useRef<SVGPolylineElement>(null);
  const outerDotRef = useRef<SVGCircleElement>(null);
  const innerLeaderRef = useRef<SVGPolylineElement>(null);
  const innerDotRef = useRef<SVGCircleElement>(null);

  const [isFullyHidden, setIsFullyHidden] = useState(!isOpen);
  const [hoveredRing, setHoveredRing] = useState<BlueprintFocusedRing>(null);
  const [pinnedRing, setPinnedRing] = useState<BlueprintFocusedRing>(null);

  const focusedRing: BlueprintFocusedRing = hoveredRing ?? pinnedRing;

  // Manage visibility cleanly after close glide completes so hidden sheet stays out of tab order
  useEffect(() => {
    if (isOpen) {
      setIsFullyHidden(false);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      const focusTimer = setTimeout(() => {
        backButtonRef.current?.focus({ preventScroll: true });
      }, 420);
      return () => clearTimeout(focusTimer);
    }
    const hideTimer = setTimeout(() => {
      setIsFullyHidden(true);
      setHoveredRing(null);
      setPinnedRing(null);
    }, 860);
    return () => clearTimeout(hideTimer);
  }, [isOpen]);

  const togglePin = (ring: "nhic" | "zed") => {
    setPinnedRing((current) => (current === ring ? null : ring));
  };

  const handleReturnToRings = useCallback(() => {
    onBackToRings();
  }, [onBackToRings]);

  // Zero-re-render live tracking of leader dots onto the clockwise-orbiting 3D rings
  const handleAnchorsFrame = useCallback(
    (outerX: number, outerY: number, innerX: number, innerY: number) => {
      const ox = outerX.toFixed(1);
      const oy = outerY.toFixed(1);
      const ix = innerX.toFixed(1);
      const iy = innerY.toFixed(1);

      if (outerLeaderRef.current) {
        outerLeaderRef.current.setAttribute(
          "points",
          `124,72 146,72 ${ox},${oy}`
        );
      }
      if (outerDotRef.current) {
        outerDotRef.current.setAttribute("cx", ox);
        outerDotRef.current.setAttribute("cy", oy);
      }
      if (innerLeaderRef.current) {
        innerLeaderRef.current.setAttribute(
          "points",
          `478,196 454,196 ${ix},${iy}`
        );
      }
      if (innerDotRef.current) {
        innerDotRef.current.setAttribute("cx", ix);
        innerDotRef.current.setAttribute("cy", iy);
      }
    },
    []
  );

  const revealStyle = (delayMs: number, offsetY = 14): React.CSSProperties => ({
    transitionProperty: "opacity, transform",
    transitionDuration: isOpen ? "780ms" : "300ms",
    transitionDelay: isOpen ? `${delayMs}ms` : "0ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    opacity: isOpen ? 1 : 0,
    transform: isOpen
      ? "translate3d(0, 0, 0)"
      : `translate3d(0, ${offsetY}px, 0)`,
  });

  const hairlineStyle = (delayMs: number): React.CSSProperties => ({
    transitionProperty: "transform, opacity",
    transitionDuration: isOpen ? "860ms" : "260ms",
    transitionDelay: isOpen ? `${delayMs}ms` : "0ms",
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    transformOrigin: "left center",
    transform: isOpen ? "scaleX(1)" : "scaleX(0)",
    opacity: isOpen ? 1 : 0,
  });

  const pal = isLight
    ? {
        borderTop: "rgba(22, 68, 134, 0.16)",
        heading: "#0E2952",
        subHeading: "#274D84",
        body: "#304C74",
        muted: "#4F6D96",
        accent: "#285EA8",
        divider: "rgba(24, 70, 136, 0.18)",
        dividerSoft: "rgba(24, 70, 136, 0.14)",
        aura:
          "radial-gradient(circle at 48% 48%, rgba(74, 134, 222, 0.15) 0%, rgba(114, 166, 236, 0.07) 42%, rgba(238, 243, 249, 0) 72%)",
        svgGuide: "#4776B5",
        svgArrow: "#18468B",
        svgLeader: "#19488F",
        svgDot: "#0F3268",
        pillBg: "rgba(255, 255, 255, 0.78)",
        pillBgActive: "rgba(230, 240, 252, 0.96)",
        pillBorder: "rgba(24, 70, 136, 0.34)",
        pillBorderActive: "rgba(15, 50, 104, 0.78)",
        pillText: "#0E2952",
        pillShadow: "0 4px 14px rgba(16, 46, 92, 0.1)",
        pillShadowActive: "0 0 18px rgba(42, 103, 189, 0.24)",
        specRowActive: "rgba(38, 94, 174, 0.1)",
        specSheen:
          "linear-gradient(105deg, rgba(38,94,174,0) 0%, rgba(38,94,174,0.08) 50%, rgba(38,94,174,0) 100%)",
      }
    : {
        borderTop: "rgba(132, 194, 255, 0.2)",
        heading: "#EFF8FF",
        subHeading: "#D8ECFF",
        body: "rgba(183, 210, 238, 0.9)",
        muted: "#8FB7E0",
        accent: "#95CEFF",
        divider: "rgba(138, 196, 255, 0.22)",
        dividerSoft: "rgba(138, 196, 255, 0.16)",
        aura:
          "radial-gradient(circle at 48% 48%, rgba(84, 162, 255, 0.24) 0%, rgba(34, 96, 198, 0.11) 42%, rgba(5, 17, 38, 0) 72%)",
        svgGuide: "#7EB4EC",
        svgArrow: "#D8EEFF",
        svgLeader: "#D6ECFF",
        svgDot: "#F2F9FF",
        pillBg: "rgba(6, 22, 52, 0.64)",
        pillBgActive: "rgba(22, 62, 128, 0.72)",
        pillBorder: "rgba(164, 212, 255, 0.52)",
        pillBorderActive: "rgba(222, 242, 255, 0.85)",
        pillText: "#EFF8FF",
        pillShadow: "0 4px 16px rgba(2, 10, 26, 0.45)",
        pillShadowActive: "0 0 20px rgba(102, 178, 255, 0.34)",
        specRowActive: "rgba(130, 194, 255, 0.1)",
        specSheen:
          "linear-gradient(105deg, rgba(164,214,255,0) 0%, rgba(188,226,255,0.09) 50%, rgba(164,214,255,0) 100%)",
      };

  return (
    <section
      id="concept-blueprint"
      role="region"
      aria-labelledby="blueprint-section-title"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-30 w-full h-[100dvh] overflow-hidden flex flex-col will-change-transform ${
        isOpen ? "pointer-events-auto" : "pointer-events-none bp-paused"
      }`}
      style={{
        backgroundColor: isLight ? "#EEF3F9" : "#051126",
        borderTop: `1px solid ${pal.borderTop}`,
        color: pal.heading,
        // Strictly composite-only transform/opacity transitions on the sheet wrapper
        // (avoids Chromium CompositeBGColorAnimation tile-dropping on mobile GPUs!)
        transitionProperty: "transform, opacity",
        transitionDuration: "860ms, 520ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        transform: isOpen ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
        opacity: isOpen ? 1 : 0.96,
        visibility: isFullyHidden && !isOpen ? "hidden" : "visible",
        boxShadow: isOpen
          ? isLight
            ? "0 -20px 64px rgba(16, 40, 78, 0.14)"
            : "0 -24px 80px rgba(2, 8, 22, 0.72)"
          : "none",
      }}
    >
      {/* Permanent Opaque Dark Navy Blueprint Surface (base layer — never turns transparent) */}
      <div
        aria-hidden="true"
        className="blueprint-surface pointer-events-none absolute inset-0"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 84% 80% at 50% 48%, rgba(8, 28, 66, 0) 56%, rgba(2, 8, 20, 0.62) 100%)",
          }}
        />
      </div>

      {/* Pre-Painted Daylight Porcelain Whiteprint Surface (pure GPU opacity crossfade) */}
      <div
        aria-hidden="true"
        className="blueprint-surface-light pointer-events-none absolute inset-0"
        style={{
          opacity: isLight ? 1 : 0,
          transition: "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 84% 80% at 50% 48%, rgba(255, 255, 255, 0) 56%, rgba(190, 206, 226, 0.44) 100%)",
          }}
        />
      </div>

      {/* Independent Scrollable Content Viewport (isolated from static background layers) */}
      <div
        ref={scrollContainerRef}
        className="relative z-10 w-full flex-1 min-h-0 overflow-y-auto overscroll-y-contain xl:overflow-hidden"
      >
        <div className="w-full min-h-full xl:h-full max-w-[1400px] mx-auto pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:px-8 lg:px-10 pt-[max(1.75rem,env(safe-area-inset-top))] sm:pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] lg:py-5 xl:py-6 flex flex-col justify-between">
        {/* ================= TOP ARCHITECTURAL TITLE HEADER ================= */}
        <header
          className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-4 lg:pb-3"
          style={revealStyle(120, 10)}
        >
          <div className="flex items-center gap-4">
            <p
              className="text-[13px] sm:text-[14.5px] font-light uppercase tracking-[0.34em]"
              style={{ color: pal.heading }}
            >
              NHIC{" "}
              <span style={{ color: pal.accent, opacity: 0.75 }} className="mx-0.5">
                &times;
              </span>{" "}
              ZED
            </p>

            <span
              aria-hidden="true"
              className="h-3.5 w-px"
              style={{ backgroundColor: pal.divider }}
            />

            <button
              ref={backButtonRef}
              type="button"
              tabIndex={isOpen ? 0 : -1}
              onClick={handleReturnToRings}
              aria-label="Back to the 3D Intertwined Rings"
              className="group inline-flex items-center gap-1.5 min-h-[44px] px-1 text-[10px] font-light uppercase tracking-[0.26em] transition-opacity duration-300 opacity-80 hover:opacity-100 cursor-pointer rounded-sm"
              style={{ color: pal.subHeading }}
            >
              <CaretUp
                size={12}
                weight="light"
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:-translate-y-0.5"
              />
              <span>Back</span>
            </button>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block flex-1 h-px mx-4 lg:mx-8"
            style={{ ...hairlineStyle(200), backgroundColor: pal.divider }}
          />

          <div className="flex items-center gap-3.5">
            <p
              className="text-[9.5px] sm:text-[10px] font-light uppercase tracking-[0.26em]"
              style={{ color: pal.muted }}
            >
              Signature Sculpture Concept
            </p>
            <span
              aria-hidden="true"
              className="w-6 h-[2px] rounded-full"
              style={{ backgroundColor: pal.accent, opacity: 0.75 }}
            />
            {onToggleTheme ? (
              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onToggleTheme}
                aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
                title={isLight ? "Dark mode" : "Light mode"}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full opacity-75 hover:opacity-100 transition-opacity duration-300 cursor-pointer"
                style={{ color: pal.subHeading }}
              >
                {isLight ? (
                  <Moon size={15} weight="light" aria-hidden="true" />
                ) : (
                  <Sun size={15} weight="light" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>
        </header>

        {/* ================= MAIN 3-COLUMN BLUEPRINT SHOWCASE ================= */}
        <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-5 items-center py-3 lg:py-1">
          {/* LEFT PANEL: Main Concept Title & Short Editorial Description */}
          <div
            className="lg:col-span-3 flex flex-col items-start text-left order-1"
            style={revealStyle(210, 16)}
          >
            <p
              className="text-[10px] sm:text-[10.5px] font-normal uppercase tracking-[0.28em] leading-[1.65]"
              style={{ color: pal.subHeading }}
            >
              Signature
              <br />
              Ring Sculpture
            </p>

            <span
              aria-hidden="true"
              className="w-8 h-px my-3.5 lg:my-4"
              style={{ backgroundColor: pal.accent, opacity: 0.72 }}
            />

            <h2
              id="blueprint-section-title"
              className="text-[clamp(1.95rem,2.85vw,2.85rem)] font-extralight leading-[1.1] tracking-[-0.015em]"
              style={{ color: pal.heading }}
            >
              The
              <br />
              Intertwined
              <br />
              Rings
            </h2>

            <p
              className="mt-4 lg:mt-4 text-[12.5px] xl:text-[13px] font-light leading-[1.66] max-w-[280px]"
              style={{ color: pal.body }}
            >
              Two interlocking rings shaped in purposeful contrast. ZED forms
              the stronger outer ring that leads and protects, holding space for
              NHIC at the heart of their shared orbit.
            </p>
          </div>

          {/* CENTER HERO: Real-Time 3D Blueprint Wireframe Canvas + Precision Drafting Overlay */}
          <div className="lg:col-span-5 xl:col-span-6 relative flex items-center justify-center order-2 min-h-0">
            <div className="relative w-full max-w-[460px] lg:max-w-[min(510px,52dvh)] xl:max-w-[min(550px,55dvh)] aspect-[1.22/1]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2%] rounded-full animate-blueprint-breathe"
                style={{ background: pal.aura }}
              />

              {/* Subtle Technical Drafting Guide Lines, Orbital Arrows, Floor Ellipses & Live Callout Leaders */}
              <svg
                viewBox="0 0 600 492"
                className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="bpHeroArrow"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto"
                  >
                    <path d="M 1 2 L 8.5 5 L 1 8 Z" fill={pal.svgArrow} />
                  </marker>
                  <filter id="bpDotGlow" x="-100%" y="-100%" width="300%" height="300%">
                    <feGaussianBlur stdDeviation="2.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <line
                  x1="44"
                  y1="242"
                  x2="556"
                  y2="242"
                  stroke={pal.svgGuide}
                  strokeWidth="0.7"
                  strokeDasharray="4 4"
                  strokeOpacity="0.34"
                />
                <line
                  x1="296"
                  y1="14"
                  x2="296"
                  y2="462"
                  stroke={pal.svgGuide}
                  strokeWidth="0.7"
                  strokeDasharray="4 4"
                  strokeOpacity="0.34"
                />

                <circle
                  cx="296"
                  cy="242"
                  r="204"
                  fill="none"
                  stroke={pal.svgGuide}
                  strokeWidth="0.65"
                  strokeOpacity="0.24"
                />
                <circle
                  cx="296"
                  cy="242"
                  r="176"
                  fill="none"
                  stroke={pal.svgGuide}
                  strokeWidth="0.55"
                  strokeDasharray="2 5"
                  strokeOpacity="0.22"
                />

                {/* Outer Clockwise Orbit Guides (ZED) */}
                <g
                  style={{
                    opacity: focusedRing === "nhic" ? 0.3 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <path
                    d="M 318 46 A 196 196 0 0 1 408 92"
                    fill="none"
                    stroke={pal.svgArrow}
                    strokeWidth="1.25"
                    strokeOpacity="0.88"
                    markerEnd="url(#bpHeroArrow)"
                  />
                  <path
                    d="M 248 430 A 196 196 0 0 1 164 384"
                    fill="none"
                    stroke={pal.svgArrow}
                    strokeWidth="1.25"
                    strokeOpacity="0.84"
                    markerEnd="url(#bpHeroArrow)"
                  />
                </g>

                {/* Inner Counter-Clockwise Orbit Guides (NHIC around ZED) */}
                <g
                  style={{
                    opacity: focusedRing === "zed" ? 0.3 : 0.88,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <path
                    d="M 350.4 409.4 A 176 176 0 0 0 434.7 350.4"
                    fill="none"
                    stroke={pal.svgArrow}
                    strokeWidth="1.05"
                    strokeDasharray="4 3"
                    strokeOpacity="0.72"
                    markerEnd="url(#bpHeroArrow)"
                  />
                  <path
                    d="M 137.8 164.8 A 176 176 0 0 0 121.0 260.4"
                    fill="none"
                    stroke={pal.svgArrow}
                    strokeWidth="1.05"
                    strokeDasharray="4 3"
                    strokeOpacity="0.72"
                    markerEnd="url(#bpHeroArrow)"
                  />
                </g>

                <ellipse
                  cx="296"
                  cy="436"
                  rx="222"
                  ry="20"
                  fill="none"
                  stroke={pal.svgGuide}
                  strokeWidth="0.75"
                  strokeOpacity="0.3"
                />
                <ellipse
                  cx="296"
                  cy="436"
                  rx="156"
                  ry="13"
                  fill="none"
                  stroke={pal.svgGuide}
                  strokeWidth="0.8"
                  strokeOpacity="0.44"
                />

                {/* Live Leader Line -> Outer Ring (ZED) */}
                <g
                  style={{
                    opacity: focusedRing === "nhic" ? 0.34 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    ref={outerLeaderRef}
                    points="124,72 146,72 190.4,124.2"
                    fill="none"
                    stroke={pal.svgLeader}
                    strokeWidth={focusedRing === "zed" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "zed" ? "0.98" : "0.82"}
                  />
                  <circle
                    ref={outerDotRef}
                    cx="190.4"
                    cy="124.2"
                    r={focusedRing === "zed" ? "4" : "3"}
                    fill={pal.svgDot}
                    filter={isLight ? undefined : "url(#bpDotGlow)"}
                  />
                </g>

                {/* Live Leader Line -> Inner Ring (NHIC) */}
                <g
                  style={{
                    opacity: focusedRing === "zed" ? 0.34 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    ref={innerLeaderRef}
                    points="478,196 454,196 401.2,240.9"
                    fill="none"
                    stroke={pal.svgLeader}
                    strokeWidth={focusedRing === "nhic" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "nhic" ? "0.98" : "0.82"}
                  />
                  <circle
                    ref={innerDotRef}
                    cx="401.2"
                    cy="240.9"
                    r={focusedRing === "nhic" ? "4" : "3"}
                    fill={pal.svgDot}
                    filter={isLight ? undefined : "url(#bpDotGlow)"}
                  />
                </g>
              </svg>

              {/* Real-Time 3D GLSL Blueprint Wireframe Ring Sculpture */}
              <div className="relative z-10 w-full h-full">
                {isOpen || !isFullyHidden ? (
                  <BlueprintRingCanvas
                    focusedRing={focusedRing}
                    isActive={isOpen}
                    theme={theme}
                    onAnchorsFrame={handleAnchorsFrame}
                  />
                ) : null}
              </div>

              {/* Interactive Blueprint Callout Pill — ZED (Outer Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "zed"}
                aria-label="Highlight Outer Ring: ZED, turns clockwise with steady direction, strength, and quiet protection"
                onClick={() => togglePin("zed")}
                onMouseEnter={() => setHoveredRing("zed")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("zed")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[10.5%] left-[2%] sm:left-[4%] inline-flex items-center justify-center min-h-[32px] px-3.5 sm:px-4.5 rounded-full text-[10.5px] sm:text-[11px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
                style={{
                  backgroundColor:
                    focusedRing === "zed" ? pal.pillBgActive : pal.pillBg,
                  border: `1px solid ${
                    focusedRing === "zed" ? pal.pillBorderActive : pal.pillBorder
                  }`,
                  color: pal.pillText,
                  boxShadow:
                    focusedRing === "zed" ? pal.pillShadowActive : pal.pillShadow,
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                }}
              >
                ZED
              </button>

              {/* Interactive Blueprint Callout Pill — NHIC (Inner Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "nhic"}
                aria-label="Highlight Inner Ring: NHIC, orbits counter-clockwise around ZED bringing warmth, clarity, and living assurance from within"
                onClick={() => togglePin("nhic")}
                onMouseEnter={() => setHoveredRing("nhic")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("nhic")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[36%] right-[1%] sm:right-[2%] inline-flex items-center justify-center min-h-[32px] px-3.5 sm:px-4.5 rounded-full text-[10.5px] sm:text-[11px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
                style={{
                  backgroundColor:
                    focusedRing === "nhic" ? pal.pillBgActive : pal.pillBg,
                  border: `1px solid ${
                    focusedRing === "nhic" ? pal.pillBorderActive : pal.pillBorder
                  }`,
                  color: pal.pillText,
                  boxShadow:
                    focusedRing === "nhic" ? pal.pillShadowActive : pal.pillShadow,
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                }}
              >
                NHIC
              </button>
            </div>
          </div>

          {/* RIGHT PANEL: Concept / Design Intent */}
          <div
            className="lg:col-span-4 xl:col-span-3 lg:pl-6 flex flex-col order-3"
            style={{
              ...revealStyle(270, 16),
              borderLeftColor: pal.dividerSoft,
            }}
          >
            <h3
              className="text-[10.5px] font-normal uppercase tracking-[0.26em] pb-2.5 border-b"
              style={{ color: pal.heading, borderColor: pal.divider }}
            >
              Concept{" "}
              <span className="mx-1.5 opacity-60">/</span> Design Intent
            </h3>

            {/* Outer Ring · ZED Intent Row */}
            <button
              type="button"
              aria-pressed={pinnedRing === "zed"}
              onClick={() => togglePin("zed")}
              onMouseEnter={() => setHoveredRing("zed")}
              onMouseLeave={() => setHoveredRing(null)}
              onFocus={() => setHoveredRing("zed")}
              onBlur={() => setHoveredRing(null)}
              className="group w-full flex items-center gap-3.5 py-3.5 xl:py-4 text-left border-b transition-colors duration-300 cursor-pointer rounded-sm"
              style={{ borderColor: pal.dividerSoft }}
            >
              <MiniRingBlueprintIcon
                variant="outer"
                isActive={focusedRing === "zed"}
                theme={theme}
              />
              <div>
                <p
                  className="text-[10.5px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{ color: pal.heading }}
                >
                  Outer Ring <span className="mx-1 opacity-65">&middot;</span> ZED
                </p>
                <p
                  className="mt-1 text-[12px] xl:text-[12.5px] font-light leading-[1.55]"
                  style={{ color: pal.body }}
                >
                  Turns clockwise with steady direction, strength, and quiet
                  protection.
                </p>
              </div>
            </button>

            {/* Inner Ring · NHIC Intent Row */}
            <button
              type="button"
              aria-pressed={pinnedRing === "nhic"}
              onClick={() => togglePin("nhic")}
              onMouseEnter={() => setHoveredRing("nhic")}
              onMouseLeave={() => setHoveredRing(null)}
              onFocus={() => setHoveredRing("nhic")}
              onBlur={() => setHoveredRing(null)}
              className="group w-full flex items-center gap-3.5 py-3.5 xl:py-4 text-left border-b transition-colors duration-300 cursor-pointer rounded-sm"
              style={{ borderColor: pal.dividerSoft }}
            >
              <MiniRingBlueprintIcon
                variant="inner"
                isActive={focusedRing === "nhic"}
                theme={theme}
              />
              <div>
                <p
                  className="text-[10.5px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{ color: pal.heading }}
                >
                  Inner Ring <span className="mx-1 opacity-65">&middot;</span> NHIC
                </p>
                <p
                  className="mt-1 text-[12px] xl:text-[12.5px] font-light leading-[1.55]"
                  style={{ color: pal.body }}
                >
                  Orbits counter-clockwise around ZED, bringing warmth, clarity,
                  and living assurance within.
                </p>
              </div>
            </button>

            {/* Together Synthesis */}
            <p
              className="pt-3.5 xl:pt-4 text-[12px] xl:text-[12.5px] font-light leading-[1.64]"
              style={{ color: pal.body }}
            >
              Interlocked in opposing orbits, ZED turns clockwise to guide and
              shield the journey while NHIC glides counter-clockwise along his
              ring — uniting strength and peace in continuous harmony.
            </p>
          </div>
        </div>

        {/* ================= BOTTOM TECHNICAL DOCUMENTATION ROW ================= */}
        <div className="relative shrink-0 mt-4 lg:mt-2 pt-4 lg:pt-3.5 pb-4 lg:pb-3.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.44fr_0.88fr_0.92fr_1.16fr] gap-y-7 md:gap-x-8 lg:gap-x-0">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{ ...hairlineStyle(310), backgroundColor: pal.divider }}
          />

          {/* 1. ORTHOGRAPHIC VIEWS */}
          <div className="lg:pr-6 flex flex-col" style={revealStyle(360, 14)}>
            <h3
              className="text-[10px] font-normal uppercase tracking-[0.24em] mb-2.5"
              style={{ color: pal.subHeading }}
            >
              Orthographic Views
            </h3>
            <div className="flex-1 flex items-center">
              <OrthographicViewsDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
                theme={theme}
              />
            </div>
          </div>

          {/* 2. MOTION DIAGRAM */}
          <div
            className="lg:px-5 lg:border-l flex flex-col"
            style={{ ...revealStyle(450, 14), borderColor: pal.dividerSoft }}
          >
            <h3
              className="text-[10px] font-normal uppercase tracking-[0.24em] mb-2.5"
              style={{ color: pal.subHeading }}
            >
              Motion Diagram
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <MotionFlowDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
                theme={theme}
              />
            </div>
          </div>

          {/* 3. CROSS-SECTION DETAIL */}
          <div
            className="lg:px-5 lg:border-l flex flex-col"
            style={{ ...revealStyle(530, 14), borderColor: pal.dividerSoft }}
          >
            <h3
              className="text-[10px] font-normal uppercase tracking-[0.24em] mb-2.5"
              style={{ color: pal.subHeading }}
            >
              Cross-Section Detail
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <CrossSectionDetailDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
                theme={theme}
              />
            </div>
          </div>

          {/* 4. KEY SPECIFICATIONS */}
          <div
            className="lg:pl-6 lg:border-l flex flex-col"
            style={{ ...revealStyle(600, 14), borderColor: pal.dividerSoft }}
          >
            <h3
              className="text-[10px] font-normal uppercase tracking-[0.24em] mb-2.5"
              style={{ color: pal.subHeading }}
            >
              Key Specifications
            </h3>
            <dl
              className="relative overflow-hidden border-t border-b text-[11px] xl:text-[11.5px]"
              style={{ borderColor: pal.divider }}
            >
              <div
                aria-hidden="true"
                className="bp-spec-sheen pointer-events-none absolute inset-y-0 left-0 w-24"
                style={{ background: pal.specSheen }}
              />
              {KEY_SPECIFICATIONS.map((spec, idx) => {
                const isRingFocused = spec.ring && focusedRing === spec.ring;
                const isInteractive = Boolean(spec.ring);
                return (
                  <div
                    key={spec.label}
                    onMouseEnter={
                      spec.ring ? () => setHoveredRing(spec.ring!) : undefined
                    }
                    onMouseLeave={
                      spec.ring ? () => setHoveredRing(null) : undefined
                    }
                    onClick={
                      spec.ring ? () => togglePin(spec.ring!) : undefined
                    }
                    className={`relative py-1.5 xl:py-2 px-1 -mx-1 rounded-xs flex items-baseline justify-between gap-3 transition-colors duration-300 ${
                      isInteractive ? "cursor-pointer" : ""
                    }`}
                    style={{
                      ...revealStyle(630 + idx * 55, 8),
                      borderTop:
                        idx > 0 ? `1px solid ${pal.dividerSoft}` : undefined,
                      backgroundColor: isRingFocused
                        ? pal.specRowActive
                        : undefined,
                    }}
                  >
                    <dt
                      className="font-light shrink-0 transition-colors duration-300"
                      style={{
                        color: isRingFocused ? pal.heading : pal.muted,
                      }}
                    >
                      {spec.label}
                    </dt>
                    <dd
                      className="font-normal text-right tabular-nums whitespace-nowrap transition-colors duration-300"
                      style={{ color: pal.heading }}
                    >
                      {spec.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>

        {/* ================= BOTTOM ARCHITECTURAL TITLE BLOCK FOOTER ================= */}
        <footer
          className="relative shrink-0 pt-2.5 lg:pt-3 flex flex-wrap items-center justify-between gap-3"
          style={revealStyle(760, 10)}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{ ...hairlineStyle(720), backgroundColor: pal.divider }}
          />
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="text-[10.5px] font-light tracking-[0.18em] select-none opacity-70"
              style={{ color: pal.accent }}
            >
              ///
            </span>
            <p
              className="text-[8.5px] sm:text-[9.5px] font-light uppercase tracking-[0.22em] truncate"
              style={{ color: pal.muted }}
            >
              NHIC &times; ZED
              <span className="mx-2 opacity-45">|</span>
              Intertwined Rings
              <span className="hidden sm:inline">
                <span className="mx-2 opacity-45">|</span>
                Signature Sculpture Concept
              </span>
            </p>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block flex-1 h-px mx-4"
            style={{ backgroundColor: pal.dividerSoft }}
          />

          <BlueprintEmblemMark theme={theme} />
        </footer>
        </div>
      </div>
    </section>
  );
}
