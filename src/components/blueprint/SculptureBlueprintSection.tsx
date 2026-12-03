"use client";

import { CaretUp } from "@phosphor-icons/react";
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
  { label: "Outer Ring (ZED)", value: "Ø 240 mm", ring: "zed" },
  { label: "Inner Ring (NHIC)", value: "Ø 180 mm", ring: "nhic" },
  { label: "Section Thickness", value: "8 mm / 5 mm" },
  { label: "Material (Concept)", value: "Brushed Metal / Anodized Alloy" },
  { label: "Finish", value: "Satin / High Polish" },
];

export interface SculptureBlueprintSectionProps {
  /** Controls the silky full-screen slide-up presentation (zero manual page scrolling). */
  isOpen: boolean;
  /** Smoothly glides the Blueprint sheet back down to reveal the Hero 3D Two-Ring Sculpture. */
  onBackToRings: () => void;
}

/**
 * Functional Blueprint-Inspired Concept Section — "The Intertwined Rings"
 * ----------------------------------------------------------------------------
 * Full-screen architectural CAD concept sheet presented via a silky GPU-composited
 * slide transition triggered strictly by the Concept / Back to Rings controls
 * (no accidental manual page scrolling).
 */
export function SculptureBlueprintSection({
  isOpen,
  onBackToRings,
}: SculptureBlueprintSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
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
      if (sectionRef.current) {
        sectionRef.current.scrollTop = 0;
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

  return (
    <section
      ref={sectionRef}
      id="concept-blueprint"
      role="region"
      aria-labelledby="blueprint-section-title"
      aria-hidden={!isOpen}
      className={`blueprint-surface fixed inset-0 z-30 w-full h-[100dvh] overflow-y-auto lg:overflow-hidden border-t border-[#84C2FF]/20 text-[#EBF5FF] flex flex-col will-change-transform ${
        isOpen ? "pointer-events-auto" : "pointer-events-none bp-paused"
      }`}
      style={{
        transitionProperty: "transform, opacity",
        transitionDuration: "860ms, 520ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        transform: isOpen ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
        opacity: isOpen ? 1 : 0.96,
        visibility: isFullyHidden && !isOpen ? "hidden" : "visible",
        boxShadow: isOpen ? "0 -24px 80px rgba(2, 8, 22, 0.72)" : "none",
      }}
    >
      {/* Restrained vignette framing the architectural sheet */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 84% 80% at 50% 48%, rgba(8, 28, 66, 0) 56%, rgba(2, 8, 20, 0.62) 100%)",
        }}
      />

      <div className="relative z-10 w-full flex-1 min-h-0 max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 lg:py-5 xl:py-6 flex flex-col justify-between">
        {/* ================= TOP ARCHITECTURAL TITLE HEADER ================= */}
        <header
          className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-4 lg:pb-3"
          style={revealStyle(120, 10)}
        >
          <div className="flex items-center gap-4 sm:gap-5">
            <p className="text-[13px] sm:text-[14.5px] font-light uppercase tracking-[0.34em] text-[#EDF6FF]">
              NHIC <span className="text-[#85BEFA]/75 mx-0.5">&times;</span> ZED
            </p>

            <button
              ref={backButtonRef}
              type="button"
              tabIndex={isOpen ? 0 : -1}
              onClick={handleReturnToRings}
              aria-label="Back to the 3D Intertwined Rings"
              className="group inline-flex items-center gap-2 min-h-[36px] px-3.5 sm:px-4 rounded-full text-[9.5px] sm:text-[10px] font-light uppercase tracking-[0.22em] text-[#CFE7FF] hover:text-white transition-all duration-300 cursor-pointer"
              style={{
                backgroundColor: "rgba(7, 25, 58, 0.62)",
                border: "1px solid rgba(154, 206, 255, 0.36)",
                backdropFilter: "blur(8px)",
              }}
            >
              <CaretUp
                size={12}
                weight="light"
                aria-hidden="true"
                className="text-[#9FD0FF] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:text-white"
              />
              <span>Back to Rings</span>
            </button>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block flex-1 h-px bg-[#8AC4FF]/22 mx-4 lg:mx-8"
            style={hairlineStyle(200)}
          />

          <div className="flex items-center gap-3.5">
            <p className="text-[9.5px] sm:text-[10px] font-light uppercase tracking-[0.26em] text-[#8FB7E0]">
              Signature Sculpture Concept
            </p>
            <span
              aria-hidden="true"
              className="w-6 h-[2px] bg-[#95CEFF]/75 rounded-full"
            />
          </div>
        </header>

        {/* ================= MAIN 3-COLUMN BLUEPRINT SHOWCASE ================= */}
        <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-5 items-center py-3 lg:py-1">
          {/* LEFT PANEL: Main Concept Title & Short Editorial Description */}
          <div
            className="lg:col-span-3 flex flex-col items-start text-left order-1"
            style={revealStyle(210, 16)}
          >
            <p className="text-[10px] sm:text-[10.5px] font-normal uppercase tracking-[0.28em] leading-[1.65] text-[#9CC5ED]">
              Signature
              <br />
              Ring Sculpture
            </p>

            <span
              aria-hidden="true"
              className="w-8 h-px bg-[#9AD1FF]/75 my-3.5 lg:my-4"
            />

            <h2
              id="blueprint-section-title"
              className="text-[clamp(1.95rem,2.85vw,2.85rem)] font-extralight leading-[1.1] tracking-[-0.015em] text-[#EFF8FF]"
            >
              The
              <br />
              Intertwined
              <br />
              Rings
            </h2>

            <p className="mt-4 lg:mt-4 text-[12.5px] xl:text-[13px] font-light leading-[1.66] text-[#B7D2EE]/88 max-w-[280px]">
              Two interlocking rings shaped in purposeful contrast. ZED forms
              the stronger outer ring that leads and protects, holding space for
              NHIC at the heart of their shared orbit.
            </p>
          </div>

          {/* CENTER HERO: Real-Time 3D Blueprint Wireframe Canvas + Precision Drafting Overlay */}
          <div className="lg:col-span-5 xl:col-span-6 relative flex items-center justify-center order-2 min-h-0">
            <div className="relative w-full max-w-[460px] lg:max-w-[min(510px,52dvh)] xl:max-w-[min(550px,55dvh)] aspect-[1.22/1]">
              {/* Soft royal-cerulean radial aura strictly centered behind the wireframe rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[8%] rounded-full blur-3xl animate-blueprint-breathe"
                style={{
                  background:
                    "radial-gradient(circle at 48% 48%, rgba(84, 162, 255, 0.28) 0%, rgba(34, 96, 198, 0.14) 48%, rgba(5, 17, 38, 0) 76%)",
                }}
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
                    <path d="M 1 2 L 8.5 5 L 1 8 Z" fill="#DFF1FF" />
                  </marker>
                  <filter id="bpDotGlow" x="-100%" y="-100%" width="300%" height="300%">
                    <feGaussianBlur stdDeviation="2.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Horizontal & Vertical Dashed Construction Centerlines */}
                <line
                  x1="44"
                  y1="242"
                  x2="556"
                  y2="242"
                  stroke="#7EB4EC"
                  strokeWidth="0.7"
                  strokeDasharray="4 4"
                  strokeOpacity="0.34"
                />
                <line
                  x1="296"
                  y1="14"
                  x2="296"
                  y2="462"
                  stroke="#7EB4EC"
                  strokeWidth="0.7"
                  strokeDasharray="4 4"
                  strokeOpacity="0.34"
                />

                {/* Fine Concentric Outer Circular Construction Guides */}
                <circle
                  cx="296"
                  cy="242"
                  r="204"
                  fill="none"
                  stroke="#7DB4EC"
                  strokeWidth="0.65"
                  strokeOpacity="0.24"
                />
                <circle
                  cx="296"
                  cy="242"
                  r="176"
                  fill="none"
                  stroke="#7DB4EC"
                  strokeWidth="0.55"
                  strokeDasharray="2 5"
                  strokeOpacity="0.2"
                />

                {/* Directional Clockwise Orbital Motion Guide Arrows (Top-Right & Bottom-Left) */}
                <path
                  d="M 318 46 A 196 196 0 0 1 408 92"
                  fill="none"
                  stroke="#D8EEFF"
                  strokeWidth="1.25"
                  strokeOpacity="0.88"
                  markerEnd="url(#bpHeroArrow)"
                />
                <path
                  d="M 248 430 A 196 196 0 0 1 164 384"
                  fill="none"
                  stroke="#D8EEFF"
                  strokeWidth="1.25"
                  strokeOpacity="0.84"
                  markerEnd="url(#bpHeroArrow)"
                />

                {/* Grounded Perspective Platform Ellipses Underneath the Sculpture */}
                <ellipse
                  cx="296"
                  cy="436"
                  rx="222"
                  ry="20"
                  fill="none"
                  stroke="#7BB4EE"
                  strokeWidth="0.75"
                  strokeOpacity="0.3"
                />
                <ellipse
                  cx="296"
                  cy="436"
                  rx="156"
                  ry="13"
                  fill="none"
                  stroke="#9ACBFF"
                  strokeWidth="0.8"
                  strokeOpacity="0.42"
                />

                {/* Live Leader Line -> Outer Ring (ZED) */}
                <g
                  style={{
                    opacity: focusedRing === "nhic" ? 0.36 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    ref={outerLeaderRef}
                    points="124,72 146,72 190.4,124.2"
                    fill="none"
                    stroke="#D6ECFF"
                    strokeWidth={focusedRing === "zed" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "zed" ? "0.98" : "0.82"}
                  />
                  <circle
                    ref={outerDotRef}
                    cx="190.4"
                    cy="124.2"
                    r={focusedRing === "zed" ? "4" : "3"}
                    fill="#F2F9FF"
                    filter="url(#bpDotGlow)"
                  />
                </g>

                {/* Live Leader Line -> Inner Ring (NHIC) */}
                <g
                  style={{
                    opacity: focusedRing === "zed" ? 0.36 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    ref={innerLeaderRef}
                    points="478,196 454,196 401.2,240.9"
                    fill="none"
                    stroke="#D6ECFF"
                    strokeWidth={focusedRing === "nhic" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "nhic" ? "0.98" : "0.82"}
                  />
                  <circle
                    ref={innerDotRef}
                    cx="401.2"
                    cy="240.9"
                    r={focusedRing === "nhic" ? "4" : "3"}
                    fill="#F2F9FF"
                    filter="url(#bpDotGlow)"
                  />
                </g>
              </svg>

              {/* Real-Time 3D GLSL Blueprint Wireframe Ring Sculpture (Clockwise Continuous Flow) */}
              <div className="relative z-10 w-full h-full">
                <BlueprintRingCanvas
                  focusedRing={focusedRing}
                  isActive={isOpen}
                  onAnchorsFrame={handleAnchorsFrame}
                />
              </div>

              {/* Interactive Blueprint Callout Pill — ZED (Outer Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "zed"}
                aria-label="Highlight Outer Ring: ZED, leads with direction, strength, and quiet protection"
                onClick={() => togglePin("zed")}
                onMouseEnter={() => setHoveredRing("zed")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("zed")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[10.5%] left-[2%] sm:left-[4%] inline-flex items-center justify-center min-h-[32px] px-3.5 sm:px-4.5 rounded-full text-[10.5px] sm:text-[11px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
                style={{
                  backgroundColor:
                    focusedRing === "zed"
                      ? "rgba(22, 62, 128, 0.72)"
                      : "rgba(6, 22, 52, 0.64)",
                  border: `1px solid ${
                    focusedRing === "zed"
                      ? "rgba(222, 242, 255, 0.85)"
                      : "rgba(164, 212, 255, 0.52)"
                  }`,
                  color: "#EFF8FF",
                  boxShadow:
                    focusedRing === "zed"
                      ? "0 0 20px rgba(102, 178, 255, 0.34)"
                      : "0 4px 16px rgba(2, 10, 26, 0.45)",
                  backdropFilter: "blur(8px)",
                }}
              >
                ZED
              </button>

              {/* Interactive Blueprint Callout Pill — NHIC (Inner Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "nhic"}
                aria-label="Highlight Inner Ring: NHIC, brings warmth, clarity, and steady assurance within"
                onClick={() => togglePin("nhic")}
                onMouseEnter={() => setHoveredRing("nhic")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("nhic")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[36%] right-[1%] sm:right-[2%] inline-flex items-center justify-center min-h-[32px] px-3.5 sm:px-4.5 rounded-full text-[10.5px] sm:text-[11px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
                style={{
                  backgroundColor:
                    focusedRing === "nhic"
                      ? "rgba(22, 62, 128, 0.72)"
                      : "rgba(6, 22, 52, 0.64)",
                  border: `1px solid ${
                    focusedRing === "nhic"
                      ? "rgba(222, 242, 255, 0.85)"
                      : "rgba(164, 212, 255, 0.52)"
                  }`,
                  color: "#EFF8FF",
                  boxShadow:
                    focusedRing === "nhic"
                      ? "0 0 20px rgba(102, 178, 255, 0.34)"
                      : "0 4px 16px rgba(2, 10, 26, 0.45)",
                  backdropFilter: "blur(8px)",
                }}
              >
                NHIC
              </button>
            </div>
          </div>

          {/* RIGHT PANEL: Concept / Design Intent */}
          <div
            className="lg:col-span-4 xl:col-span-3 lg:border-l lg:border-[#8AC4FF]/18 lg:pl-6 flex flex-col order-3"
            style={revealStyle(270, 16)}
          >
            <h3 className="text-[10.5px] font-normal uppercase tracking-[0.26em] text-[#DFF0FF] pb-2.5 border-b border-[#8AC4FF]/22">
              Concept <span className="mx-1.5 text-[#7FB5EC]/70">/</span> Design
              Intent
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
              className="group w-full flex items-center gap-3.5 py-3.5 xl:py-4 text-left border-b border-[#8AC4FF]/16 transition-colors duration-300 cursor-pointer rounded-sm"
            >
              <MiniRingBlueprintIcon
                variant="outer"
                isActive={focusedRing === "zed"}
              />
              <div>
                <p
                  className="text-[10.5px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{
                    color: focusedRing === "zed" ? "#FFFFFF" : "#E5F3FF",
                  }}
                >
                  Outer Ring <span className="mx-1 text-[#7FB5EC]/75">&middot;</span> ZED
                </p>
                <p className="mt-1 text-[12px] xl:text-[12.5px] font-light leading-[1.55] text-[#A8C7E8]">
                  Leads with direction, strength, and quiet protection.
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
              className="group w-full flex items-center gap-3.5 py-3.5 xl:py-4 text-left border-b border-[#8AC4FF]/16 transition-colors duration-300 cursor-pointer rounded-sm"
            >
              <MiniRingBlueprintIcon
                variant="inner"
                isActive={focusedRing === "nhic"}
              />
              <div>
                <p
                  className="text-[10.5px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{
                    color: focusedRing === "nhic" ? "#FFFFFF" : "#E5F3FF",
                  }}
                >
                  Inner Ring <span className="mx-1 text-[#7FB5EC]/75">&middot;</span> NHIC
                </p>
                <p className="mt-1 text-[12px] xl:text-[12.5px] font-light leading-[1.55] text-[#A8C7E8]">
                  Brings warmth, clarity, and steady assurance within.
                </p>
              </div>
            </button>

            {/* Together Synthesis */}
            <p className="pt-3.5 xl:pt-4 text-[12px] xl:text-[12.5px] font-light leading-[1.64] text-[#B8D3EF]/90">
              Interlocked as one inseparable form, ZED sets the direction and
              shields the journey while NHIC anchors it with assurance, uniting
              strength and peace in one continuous orbit.
            </p>
          </div>
        </div>

        {/* ================= BOTTOM TECHNICAL DOCUMENTATION ROW ================= */}
        <div className="relative shrink-0 mt-4 lg:mt-2 pt-4 lg:pt-3.5 pb-4 lg:pb-3.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.44fr_0.88fr_0.92fr_1.16fr] gap-y-7 md:gap-x-8 lg:gap-x-0">
          {/* Precision horizontal drafting rule that draws smoothly across on open */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[#8AC4FF]/24"
            style={hairlineStyle(310)}
          />

          {/* 1. ORTHOGRAPHIC VIEWS */}
          <div
            className="lg:pr-6 flex flex-col"
            style={revealStyle(360, 14)}
          >
            <h3 className="text-[10px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-2.5">
              Orthographic Views
            </h3>
            <div className="flex-1 flex items-center">
              <OrthographicViewsDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
              />
            </div>
          </div>

          {/* 2. MOTION DIAGRAM */}
          <div
            className="lg:px-5 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col"
            style={revealStyle(450, 14)}
          >
            <h3 className="text-[10px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-2.5">
              Motion Diagram
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <MotionFlowDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
              />
            </div>
          </div>

          {/* 3. CROSS-SECTION DETAIL */}
          <div
            className="lg:px-5 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col"
            style={revealStyle(530, 14)}
          >
            <h3 className="text-[10px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-2.5">
              Cross-Section Detail
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <CrossSectionDetailDiagram
                isOpen={isOpen}
                focusedRing={focusedRing}
              />
            </div>
          </div>

          {/* 4. KEY SPECIFICATIONS */}
          <div
            className="lg:pl-6 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col"
            style={revealStyle(600, 14)}
          >
            <h3 className="text-[10px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-2.5">
              Key Specifications
            </h3>
            <dl className="relative overflow-hidden divide-y divide-[#8AC4FF]/16 border-t border-b border-[#8AC4FF]/20 text-[11px] xl:text-[11.5px]">
              {/* Whisper-subtle metallic light sweep gliding across the spec sheet */}
              <div
                aria-hidden="true"
                className="bp-spec-sheen pointer-events-none absolute inset-y-0 left-0 w-24"
                style={{
                  background:
                    "linear-gradient(105deg, rgba(164,214,255,0) 0%, rgba(188,226,255,0.09) 50%, rgba(164,214,255,0) 100%)",
                }}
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
                      isInteractive
                        ? "cursor-pointer hover:bg-[#82C2FF]/[0.07]"
                        : "hover:bg-[#82C2FF]/[0.035]"
                    }`}
                    style={{
                      ...revealStyle(630 + idx * 55, 8),
                      backgroundColor: isRingFocused
                        ? "rgba(130, 194, 255, 0.1)"
                        : undefined,
                    }}
                  >
                    <dt
                      className="font-light shrink-0 transition-colors duration-300"
                      style={{
                        color: isRingFocused ? "#EFF8FF" : "#9EC1E6",
                      }}
                    >
                      {spec.label}
                    </dt>
                    <dd
                      className="font-normal text-right tabular-nums whitespace-nowrap transition-colors duration-300"
                      style={{
                        color: isRingFocused ? "#FFFFFF" : "#E7F4FF",
                      }}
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
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[#8AC4FF]/20"
            style={hairlineStyle(720)}
          />
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="text-[10.5px] font-light tracking-[0.18em] text-[#8AC4FF]/70 select-none"
            >
              ///
            </span>
            <p className="text-[8.5px] sm:text-[9.5px] font-light uppercase tracking-[0.22em] text-[#85AED9] truncate">
              NHIC &times; ZED
              <span className="mx-2 text-[#75A6DA]/45">|</span>
              Intertwined Rings
              <span className="hidden sm:inline">
                <span className="mx-2 text-[#75A6DA]/45">|</span>
                Signature Sculpture Concept
              </span>
            </p>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block flex-1 h-px bg-[#8AC4FF]/16 mx-4"
          />

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleReturnToRings}
              aria-label="Scroll smoothly back up to the 2 Rings"
              className="group inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-full text-[8.5px] sm:text-[9px] font-light uppercase tracking-[0.22em] text-[#9BC4EE] hover:text-[#EFF8FF] transition-colors duration-300 cursor-pointer"
            >
              <CaretUp
                size={11}
                weight="light"
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:-translate-y-0.5"
              />
              <span>Back to Rings</span>
            </button>
            <BlueprintEmblemMark />
          </div>
        </footer>
      </div>
    </section>
  );
}
