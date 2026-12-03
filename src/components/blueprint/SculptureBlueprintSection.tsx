"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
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
}

const KEY_SPECIFICATIONS: KeySpecificationRow[] = [
  { label: "Outer Ring (NHIC)", value: "Ø 240 mm" },
  { label: "Inner Ring (ZED)", value: "Ø 180 mm" },
  { label: "Section Thickness", value: "8 mm / 5 mm" },
  { label: "Material (Concept)", value: "Brushed Metal / Anodized Alloy" },
  { label: "Finish", value: "Satin / High Polish" },
];

/**
 * Functional Blueprint-Inspired Concept Section — "The Intertwined Rings"
 * ----------------------------------------------------------------------------
 * Faithfully translates the architectural CAD concept sheet into a live,
 * responsive web presentation combining a real-time 3D GLSL wireframe canvas,
 * interactive NHIC/ZED callouts & design-intent emphasis, orthographic views,
 * motion flow diagram, cutaway cross-section profile, and key specifications.
 */
export function SculptureBlueprintSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [hoveredRing, setHoveredRing] = useState<BlueprintFocusedRing>(null);
  const [pinnedRing, setPinnedRing] = useState<BlueprintFocusedRing>(null);

  const focusedRing: BlueprintFocusedRing = hoveredRing ?? pinnedRing;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const togglePin = (ring: "nhic" | "zed") => {
    setPinnedRing((current) => (current === ring ? null : ring));
  };

  return (
    <section
      ref={sectionRef}
      id="concept-blueprint"
      aria-labelledby="blueprint-section-title"
      className="blueprint-surface relative w-full overflow-hidden border-t border-[#84C2FF]/16 text-[#EBF5FF]"
    >
      {/* Silky top tonal bridge from the dark hero obsidian studio into the navy blueprint board */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{
          background:
            "linear-gradient(180deg, rgba(8, 10, 12, 0.92) 0%, rgba(5, 17, 38, 0) 100%)",
        }}
      />

      {/* Restrained vignette framing the architectural sheet */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 84% 80% at 50% 48%, rgba(8, 28, 66, 0) 56%, rgba(2, 8, 20, 0.62) 100%)",
        }}
      />

      <div
        className="relative z-10 max-w-[1400px] mx-auto px-5 sm:px-9 lg:px-12 py-12 sm:py-16 lg:py-18 transition-all duration-[850ms]"
        style={{
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          opacity: isRevealed ? 1 : 0,
          transform: isRevealed ? "translateY(0px)" : "translateY(16px)",
        }}
      >
        {/* ================= TOP ARCHITECTURAL TITLE HEADER ================= */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 lg:pb-8">
          <p className="text-[13px] sm:text-[15px] font-light uppercase tracking-[0.34em] text-[#EDF6FF]">
            NHIC <span className="text-[#85BEFA]/75 mx-0.5">&times;</span> ZED
          </p>

          <span
            aria-hidden="true"
            className="hidden sm:block flex-1 h-px bg-[#8AC4FF]/22 mx-4 lg:mx-8"
          />

          <div className="flex items-center gap-3.5">
            <p className="text-[9.5px] sm:text-[10.5px] font-light uppercase tracking-[0.26em] text-[#8FB7E0]">
              Signature Sculpture Concept{" "}
              <span className="mx-1.5 text-[#75A6DA]/60">&mdash;</span> Option IV
            </p>
            <span
              aria-hidden="true"
              className="w-6 h-[2px] bg-[#95CEFF]/75 rounded-full"
            />
          </div>
        </header>

        {/* ================= MAIN 3-COLUMN BLUEPRINT SHOWCASE ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center py-4 lg:py-8">
          {/* LEFT PANEL: Main Concept Title & Short Editorial Description */}
          <div className="lg:col-span-3 flex flex-col items-start text-left order-1">
            <p className="text-[10.5px] sm:text-[11px] font-normal uppercase tracking-[0.28em] leading-[1.7] text-[#9CC5ED]">
              Signature
              <br />
              Ring Sculpture
            </p>

            <span
              aria-hidden="true"
              className="w-8 h-px bg-[#9AD1FF]/75 my-5"
            />

            <h2
              id="blueprint-section-title"
              className="text-[clamp(2.2rem,3.4vw,3.15rem)] font-extralight leading-[1.12] tracking-[-0.015em] text-[#EFF8FF]"
            >
              The
              <br />
              Intertwined
              <br />
              Rings
            </h2>

            <p className="mt-6 text-[13px] sm:text-[13.5px] font-light leading-[1.72] text-[#B7D2EE]/88 max-w-[290px]">
              A unified sculpture of two interlocking rings&mdash;NHIC and
              ZED&mdash;expressing a continuous relationship of support,
              movement, and shared growth.
            </p>
          </div>

          {/* CENTER HERO: Real-Time 3D Blueprint Wireframe Canvas + Precision Drafting Overlay */}
          <div className="lg:col-span-5 xl:col-span-6 relative flex items-center justify-center order-2">
            <div className="relative w-full max-w-[590px] aspect-[1.22/1]">
              {/* Soft royal-cerulean radial aura strictly centered behind the wireframe rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[8%] rounded-full blur-3xl animate-blueprint-breathe"
                style={{
                  background:
                    "radial-gradient(circle at 48% 48%, rgba(84, 162, 255, 0.28) 0%, rgba(34, 96, 198, 0.14) 48%, rgba(5, 17, 38, 0) 76%)",
                }}
              />

              {/* Subtle Technical Drafting Guide Lines, Orbital Arrows, Floor Ellipses & Callout Leaders */}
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

                {/* Fine Concentric Outer Circular Construction Guide */}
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

                {/* Directional Orbital Motion Guide Arrows (Top-Right & Bottom-Left) */}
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
                  cy="432"
                  rx="222"
                  ry="20"
                  fill="none"
                  stroke="#7BB4EE"
                  strokeWidth="0.75"
                  strokeOpacity="0.3"
                />
                <ellipse
                  cx="296"
                  cy="432"
                  rx="156"
                  ry="13"
                  fill="none"
                  stroke="#9ACBFF"
                  strokeWidth="0.8"
                  strokeOpacity="0.42"
                />

                {/* Leader Line -> Outer Ring (NHIC) [projected directly onto 3D outer band] */}
                <g
                  style={{
                    opacity: focusedRing === "zed" ? 0.36 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    points="124,72 146,72 184.2,118.8"
                    fill="none"
                    stroke="#D6ECFF"
                    strokeWidth={focusedRing === "nhic" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "nhic" ? "0.98" : "0.82"}
                  />
                  <circle
                    cx="184.2"
                    cy="118.8"
                    r={focusedRing === "nhic" ? "4" : "3"}
                    fill="#F2F9FF"
                    filter="url(#bpDotGlow)"
                  />
                </g>

                {/* Leader Line -> Inner Ring (ZED) [projected directly onto 3D inner band] */}
                <g
                  style={{
                    opacity: focusedRing === "nhic" ? 0.36 : 1,
                    transition: "opacity 320ms ease",
                  }}
                >
                  <polyline
                    points="478,196 446,196 406.9,240.7"
                    fill="none"
                    stroke="#D6ECFF"
                    strokeWidth={focusedRing === "zed" ? "1.35" : "0.95"}
                    strokeOpacity={focusedRing === "zed" ? "0.98" : "0.82"}
                  />
                  <circle
                    cx="406.9"
                    cy="240.7"
                    r={focusedRing === "zed" ? "4" : "3"}
                    fill="#F2F9FF"
                    filter="url(#bpDotGlow)"
                  />
                </g>
              </svg>

              {/* Real-Time 3D GLSL Blueprint Wireframe Ring Sculpture */}
              <div className="relative z-10 w-full h-full">
                <BlueprintRingCanvas focusedRing={focusedRing} />
              </div>

              {/* Interactive Blueprint Callout Pill — NHIC (Outer Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "nhic"}
                aria-label="Highlight Outer Ring: NHIC — Presence, support, and stability"
                onClick={() => togglePin("nhic")}
                onMouseEnter={() => setHoveredRing("nhic")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("nhic")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[11%] left-[2%] sm:left-[4%] inline-flex items-center justify-center min-h-[34px] px-4 sm:px-5 rounded-full text-[11px] sm:text-[12px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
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

              {/* Interactive Blueprint Callout Pill — ZED (Inner Ring) */}
              <button
                type="button"
                aria-pressed={pinnedRing === "zed"}
                aria-label="Highlight Inner Ring: ZED — Perspective, growth, and identity"
                onClick={() => togglePin("zed")}
                onMouseEnter={() => setHoveredRing("zed")}
                onMouseLeave={() => setHoveredRing(null)}
                onFocus={() => setHoveredRing("zed")}
                onBlur={() => setHoveredRing(null)}
                className="absolute z-20 top-[36.5%] right-[1%] sm:right-[2%] inline-flex items-center justify-center min-h-[34px] px-4 sm:px-5 rounded-full text-[11px] sm:text-[12px] font-light uppercase tracking-[0.26em] transition-all duration-300 cursor-pointer"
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
            </div>
          </div>

          {/* RIGHT PANEL: Concept / Design Intent */}
          <div className="lg:col-span-4 xl:col-span-3 lg:border-l lg:border-[#8AC4FF]/18 lg:pl-7 flex flex-col order-3">
            <h3 className="text-[11px] font-normal uppercase tracking-[0.26em] text-[#DFF0FF] pb-3.5 border-b border-[#8AC4FF]/22">
              Concept <span className="mx-1.5 text-[#7FB5EC]/70">/</span> Design
              Intent
            </h3>

            {/* Outer Ring — NHIC Intent Row */}
            <button
              type="button"
              aria-pressed={pinnedRing === "nhic"}
              onClick={() => togglePin("nhic")}
              onMouseEnter={() => setHoveredRing("nhic")}
              onMouseLeave={() => setHoveredRing(null)}
              onFocus={() => setHoveredRing("nhic")}
              onBlur={() => setHoveredRing(null)}
              className="group w-full flex items-center gap-4 py-5 text-left border-b border-[#8AC4FF]/16 transition-colors duration-300 cursor-pointer rounded-sm"
            >
              <MiniRingBlueprintIcon
                variant="outer"
                isActive={focusedRing === "nhic"}
              />
              <div>
                <p
                  className="text-[11px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{
                    color: focusedRing === "nhic" ? "#FFFFFF" : "#E5F3FF",
                  }}
                >
                  Outer Ring &mdash; NHIC
                </p>
                <p className="mt-1.5 text-[12.5px] sm:text-[13px] font-light leading-[1.6] text-[#A8C7E8]">
                  Symbolizes presence, support, and stability.
                </p>
              </div>
            </button>

            {/* Inner Ring — ZED Intent Row */}
            <button
              type="button"
              aria-pressed={pinnedRing === "zed"}
              onClick={() => togglePin("zed")}
              onMouseEnter={() => setHoveredRing("zed")}
              onMouseLeave={() => setHoveredRing(null)}
              onFocus={() => setHoveredRing("zed")}
              onBlur={() => setHoveredRing(null)}
              className="group w-full flex items-center gap-4 py-5 text-left border-b border-[#8AC4FF]/16 transition-colors duration-300 cursor-pointer rounded-sm"
            >
              <MiniRingBlueprintIcon
                variant="inner"
                isActive={focusedRing === "zed"}
              />
              <div>
                <p
                  className="text-[11px] font-medium uppercase tracking-[0.18em] transition-colors duration-300"
                  style={{
                    color: focusedRing === "zed" ? "#FFFFFF" : "#E5F3FF",
                  }}
                >
                  Inner Ring &mdash; ZED
                </p>
                <p className="mt-1.5 text-[12.5px] sm:text-[13px] font-light leading-[1.6] text-[#A8C7E8]">
                  Symbolizes perspective, growth, and identity.
                </p>
              </div>
            </button>

            {/* Together Synthesis */}
            <p className="pt-5 text-[12.5px] sm:text-[13px] font-light leading-[1.72] text-[#B8D3EF]/90">
              Together, the two rings form a continuous, interconnected
              system&mdash;where stability enables growth, and a growing
              perspective brings renewed strength and identity.
            </p>
          </div>
        </div>

        {/* ================= BOTTOM TECHNICAL DOCUMENTATION ROW ================= */}
        <div className="mt-6 lg:mt-8 border-t border-[#8AC4FF]/22 pt-7 pb-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.48fr_0.92fr_0.96fr_1.04fr] gap-y-9 md:gap-x-8 lg:gap-x-0">
          {/* 1. ORTHOGRAPHIC VIEWS */}
          <div className="lg:pr-7 flex flex-col">
            <h3 className="text-[10.5px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-4">
              Orthographic Views
            </h3>
            <div className="flex-1 flex items-center">
              <OrthographicViewsDiagram />
            </div>
          </div>

          {/* 2. MOTION DIAGRAM */}
          <div className="lg:px-6 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col">
            <h3 className="text-[10.5px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-4">
              Motion Diagram
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <MotionFlowDiagram />
            </div>
          </div>

          {/* 3. CROSS-SECTION DETAIL */}
          <div className="lg:px-6 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col">
            <h3 className="text-[10.5px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-4">
              Cross-Section Detail
            </h3>
            <div className="flex-1 flex items-center justify-center">
              <CrossSectionDetailDiagram />
            </div>
          </div>

          {/* 4. KEY SPECIFICATIONS */}
          <div className="lg:pl-7 lg:border-l lg:border-[#8AC4FF]/16 flex flex-col">
            <h3 className="text-[10.5px] font-normal uppercase tracking-[0.24em] text-[#D8ECFF] mb-4">
              Key Specifications
            </h3>
            <dl className="divide-y divide-[#8AC4FF]/16 border-t border-b border-[#8AC4FF]/20 text-[11.5px] sm:text-[12px]">
              {KEY_SPECIFICATIONS.map((spec) => (
                <div
                  key={spec.label}
                  className="py-2.5 flex items-baseline justify-between gap-4"
                >
                  <dt className="font-light text-[#9EC1E6] shrink-0">
                    {spec.label}
                  </dt>
                  <dd className="font-normal text-[#E7F4FF] text-right tabular-nums">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* ================= BOTTOM ARCHITECTURAL TITLE BLOCK FOOTER ================= */}
        <footer className="border-t border-[#8AC4FF]/20 pt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              aria-hidden="true"
              className="text-[11px] font-light tracking-[0.18em] text-[#8AC4FF]/70 select-none"
            >
              ///
            </span>
            <p className="text-[9px] sm:text-[10px] font-light uppercase tracking-[0.22em] text-[#85AED9] truncate">
              NHIC &times; ZED &nbsp;&mdash;&nbsp; Intertwined Rings
              <span className="mx-2.5 text-[#75A6DA]/45">|</span>
              Signature Sculpture Concept
              <span className="hidden sm:inline">
                <span className="mx-2.5 text-[#75A6DA]/45">|</span>
                Option IV
              </span>
            </p>
          </div>

          <span
            aria-hidden="true"
            className="hidden md:block flex-1 h-px bg-[#8AC4FF]/16 mx-4"
          />

          <BlueprintEmblemMark />
        </footer>
      </div>
    </section>
  );
}
