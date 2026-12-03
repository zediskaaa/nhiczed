"use client";

interface MiniRingBlueprintIconProps {
  variant: "outer" | "inner";
  isActive?: boolean;
}

/**
 * Miniature glowing wireframe ring emblem used inside the right-hand
 * CONCEPT / DESIGN INTENT panel for OUTER RING — NHIC and INNER RING — ZED.
 */
export function MiniRingBlueprintIcon({
  variant,
  isActive = false,
}: MiniRingBlueprintIconProps) {
  const isOuter = variant === "outer";
  const rx = isOuter ? 22 : 17;
  const ry = isOuter ? 14 : 11;
  const bandStroke = isOuter ? 4.8 : 3.6;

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
          <stop offset="0%" stopColor="#F0F8FF" />
          <stop offset="50%" stopColor="#8CC6FF" />
          <stop offset="100%" stopColor="#D6ECFF" />
        </linearGradient>
      </defs>

      <g transform="rotate(-44 32 32)">
        {/* Soft luminous aura */}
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
        {/* Translucent machined section body */}
        <ellipse
          cx="32"
          cy="32"
          rx={rx}
          ry={ry}
          fill="none"
          stroke={`url(#bpMiniGrad-${variant})`}
          strokeWidth={bandStroke}
          strokeOpacity={isActive ? 0.45 : 0.28}
        />
        {/* Crisp outer & inner CAD contour lines */}
        <ellipse
          cx="32"
          cy="32"
          rx={rx + bandStroke * 0.48}
          ry={ry + bandStroke * 0.48}
          fill="none"
          stroke="#E6F4FF"
          strokeWidth="1.05"
          strokeOpacity={isActive ? 0.98 : 0.85}
        />
        <ellipse
          cx="32"
          cy="32"
          rx={rx - bandStroke * 0.48}
          ry={ry - bandStroke * 0.48}
          fill="none"
          stroke="#98CCFF"
          strokeWidth="0.85"
          strokeOpacity={isActive ? 0.88 : 0.65}
        />
      </g>
    </svg>
  );
}

/**
 * Orthographic Projections Module (Front View, Side View, Top View)
 * complete with CAD dimension arrows, extension lines, centerlines, and glowing wireframes.
 */
export function OrthographicViewsDiagram() {
  return (
    <div className="w-full">
      <svg
        viewBox="0 0 430 162"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Orthographic engineering projections: Front View (240mm by 200mm), Side View (90mm depth), and Top View (240mm width)"
      >
        <defs>
          <filter id="bpOrthoGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="bpOrthoStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EFF8FF" />
            <stop offset="48%" stopColor="#85C2FF" />
            <stop offset="100%" stopColor="#CFE8FF" />
          </linearGradient>
          <marker
            id="bpArrowStart"
            viewBox="0 0 8 8"
            refX="1"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M 7 1.5 L 1 4 L 7 6.5" fill="none" stroke="#9BC8F5" strokeWidth="1" />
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
            <path d="M 1 1.5 L 7 4 L 1 6.5" fill="none" stroke="#9BC8F5" strokeWidth="1" />
          </marker>
        </defs>

        {/* ================= 1. FRONT VIEW (Ø 240 mm × 200 mm) ================= */}
        <g transform="translate(0, 0)">
          {/* Horizontal dimension Ø 240 mm */}
          <line x1="42" y1="22" x2="42" y2="52" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line x1="154" y1="22" x2="154" y2="52" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line
            x1="44"
            y1="26"
            x2="152"
            y2="26"
            stroke="#9BC8F5"
            strokeWidth="0.75"
            markerStart="url(#bpArrowStart)"
            markerEnd="url(#bpArrowEnd)"
          />
          <text
            x="98"
            y="18"
            textAnchor="middle"
            fill="#C7E2FC"
            fontSize="8.5"
            letterSpacing="0.06em"
            fontWeight="300"
          >
            Ø 240 mm
          </text>

          {/* Vertical dimension 200 mm */}
          <line x1="18" y1="44" x2="44" y2="44" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line x1="18" y1="128" x2="44" y2="128" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line
            x1="22"
            y1="46"
            x2="22"
            y2="126"
            stroke="#9BC8F5"
            strokeWidth="0.75"
            markerStart="url(#bpArrowStart)"
            markerEnd="url(#bpArrowEnd)"
          />
          <text
            x="13"
            y="86"
            textAnchor="middle"
            fill="#C7E2FC"
            fontSize="8.2"
            letterSpacing="0.06em"
            fontWeight="300"
            transform="rotate(-90 13 86)"
          >
            200 mm
          </text>

          {/* Dashed center crosshairs */}
          <line x1="36" y1="86" x2="160" y2="86" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
          <line x1="98" y1="38" x2="98" y2="134" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

          {/* Outer Ring (NHIC) Front Elevation */}
          <g filter="url(#bpOrthoGlow)">
            <ellipse
              cx="96"
              cy="86"
              rx="51"
              ry="42"
              transform="rotate(-12 96 86)"
              fill="none"
              stroke="#6EB5FF"
              strokeWidth="8.5"
              strokeOpacity="0.22"
            />
            <ellipse
              cx="96"
              cy="86"
              rx="55"
              ry="46"
              transform="rotate(-12 96 86)"
              fill="none"
              stroke="url(#bpOrthoStroke)"
              strokeWidth="1.2"
            />
            <ellipse
              cx="96"
              cy="86"
              rx="47"
              ry="38"
              transform="rotate(-12 96 86)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.85"
              strokeOpacity="0.78"
            />
            {/* Inner Ring (ZED) Interlocked Front Elevation */}
            <ellipse
              cx="106"
              cy="91"
              rx="38"
              ry="24"
              transform="rotate(36 106 91)"
              fill="none"
              stroke="#7EC0FF"
              strokeWidth="6.5"
              strokeOpacity="0.24"
            />
            <ellipse
              cx="106"
              cy="91"
              rx="41"
              ry="27"
              transform="rotate(36 106 91)"
              fill="none"
              stroke="#EAF5FF"
              strokeWidth="1.1"
            />
            <ellipse
              cx="106"
              cy="91"
              rx="35"
              ry="21"
              transform="rotate(36 106 91)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.8"
              strokeOpacity="0.75"
            />
          </g>

          <text
            x="98"
            y="153"
            textAnchor="middle"
            fill="#A6C8EB"
            fontSize="8.5"
            letterSpacing="0.22em"
            fontWeight="400"
          >
            FRONT VIEW
          </text>
        </g>

        {/* ================= 2. SIDE VIEW (90 mm) ================= */}
        <g transform="translate(184, 0)">
          <line x1="20" y1="22" x2="20" y2="48" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line x1="68" y1="22" x2="68" y2="48" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line
            x1="22"
            y1="26"
            x2="66"
            y2="26"
            stroke="#9BC8F5"
            strokeWidth="0.75"
            markerStart="url(#bpArrowStart)"
            markerEnd="url(#bpArrowEnd)"
          />
          <text
            x="44"
            y="18"
            textAnchor="middle"
            fill="#C7E2FC"
            fontSize="8.5"
            letterSpacing="0.06em"
            fontWeight="300"
          >
            90 mm
          </text>

          <line x1="12" y1="86" x2="76" y2="86" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
          <line x1="44" y1="38" x2="44" y2="134" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

          <g filter="url(#bpOrthoGlow)">
            {/* Outer Ring Side Profile */}
            <ellipse
              cx="38"
              cy="86"
              rx="14"
              ry="44"
              transform="rotate(-5 38 86)"
              fill="none"
              stroke="#6EB5FF"
              strokeWidth="7.5"
              strokeOpacity="0.22"
            />
            <ellipse
              cx="38"
              cy="86"
              rx="17.5"
              ry="47.5"
              transform="rotate(-5 38 86)"
              fill="none"
              stroke="url(#bpOrthoStroke)"
              strokeWidth="1.2"
            />
            <ellipse
              cx="38"
              cy="86"
              rx="10.5"
              ry="40.5"
              transform="rotate(-5 38 86)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.8"
              strokeOpacity="0.76"
            />
            {/* Inner Ring Side Profile */}
            <ellipse
              cx="53"
              cy="88"
              rx="11"
              ry="31"
              transform="rotate(8 53 88)"
              fill="none"
              stroke="#7EC0FF"
              strokeWidth="5.5"
              strokeOpacity="0.24"
            />
            <ellipse
              cx="53"
              cy="88"
              rx="13.5"
              ry="33.5"
              transform="rotate(8 53 88)"
              fill="none"
              stroke="#E6F4FF"
              strokeWidth="1.05"
            />
            <ellipse
              cx="53"
              cy="88"
              rx="8.5"
              ry="28.5"
              transform="rotate(8 53 88)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.75"
              strokeOpacity="0.72"
            />
          </g>

          <text
            x="44"
            y="153"
            textAnchor="middle"
            fill="#A6C8EB"
            fontSize="8.5"
            letterSpacing="0.22em"
            fontWeight="400"
          >
            SIDE VIEW
          </text>
        </g>

        {/* ================= 3. TOP VIEW (Ø 240 mm) ================= */}
        <g transform="translate(294, 0)">
          <line x1="12" y1="22" x2="12" y2="62" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line x1="122" y1="22" x2="122" y2="62" stroke="#75A9DF" strokeWidth="0.6" strokeOpacity="0.55" />
          <line
            x1="14"
            y1="26"
            x2="120"
            y2="26"
            stroke="#9BC8F5"
            strokeWidth="0.75"
            markerStart="url(#bpArrowStart)"
            markerEnd="url(#bpArrowEnd)"
          />
          <text
            x="67"
            y="18"
            textAnchor="middle"
            fill="#C7E2FC"
            fontSize="8.5"
            letterSpacing="0.06em"
            fontWeight="300"
          >
            Ø 240 mm
          </text>

          <line x1="4" y1="86" x2="130" y2="86" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />
          <line x1="67" y1="48" x2="67" y2="124" stroke="#6FA6E0" strokeWidth="0.55" strokeDasharray="3 3" strokeOpacity="0.45" />

          <g filter="url(#bpOrthoGlow)">
            {/* Outer Ring Top Plan */}
            <ellipse
              cx="65"
              cy="84"
              rx="50"
              ry="28"
              transform="rotate(-7 65 84)"
              fill="none"
              stroke="#6EB5FF"
              strokeWidth="7.5"
              strokeOpacity="0.22"
            />
            <ellipse
              cx="65"
              cy="84"
              rx="53.5"
              ry="31.5"
              transform="rotate(-7 65 84)"
              fill="none"
              stroke="url(#bpOrthoStroke)"
              strokeWidth="1.2"
            />
            <ellipse
              cx="65"
              cy="84"
              rx="46.5"
              ry="24.5"
              transform="rotate(-7 65 84)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.8"
              strokeOpacity="0.76"
            />
            {/* Inner Ring Top Plan */}
            <ellipse
              cx="74"
              cy="91"
              rx="38"
              ry="19"
              transform="rotate(14 74 91)"
              fill="none"
              stroke="#7EC0FF"
              strokeWidth="5.5"
              strokeOpacity="0.24"
            />
            <ellipse
              cx="74"
              cy="91"
              rx="40.5"
              ry="21.5"
              transform="rotate(14 74 91)"
              fill="none"
              stroke="#EAF5FF"
              strokeWidth="1.05"
            />
            <ellipse
              cx="74"
              cy="91"
              rx="35.5"
              ry="16.5"
              transform="rotate(14 74 91)"
              fill="none"
              stroke="#8DC6FF"
              strokeWidth="0.75"
              strokeOpacity="0.74"
            />
          </g>

          <text
            x="67"
            y="153"
            textAnchor="middle"
            fill="#A6C8EB"
            fontSize="8.5"
            letterSpacing="0.22em"
            fontWeight="400"
          >
            TOP VIEW
          </text>
        </g>
      </svg>
    </div>
  );
}

/**
 * Motion Diagram Module illustrating continuous interlocking orbital flow.
 */
export function MotionFlowDiagram() {
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 180 144"
        className="w-full max-w-[184px] h-auto overflow-visible"
        role="img"
        aria-label="Motion diagram illustrating continuous orbital flow between the outer and inner rings"
      >
        <defs>
          <filter id="bpMotionGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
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
            <path d="M 1 2 L 8 5 L 1 8 Z" fill="#D8EEFF" />
          </marker>
        </defs>

        {/* Fine circular orbital guide */}
        <circle
          cx="90"
          cy="72"
          r="59"
          fill="none"
          stroke="#72A9E0"
          strokeWidth="0.6"
          strokeDasharray="2.5 3.5"
          strokeOpacity="0.45"
        />

        {/* Curved Motion Direction Arrows (slow restrained breathing) */}
        <g className="animate-blueprint-breathe">
          <path
            d="M 102 14 A 58 58 0 0 1 138 35"
            fill="none"
            stroke="#D6EDFF"
            strokeWidth="1.25"
            markerEnd="url(#bpFlowArrow)"
          />
          <path
            d="M 74 128 A 58 58 0 0 1 38 103"
            fill="none"
            stroke="#D6EDFF"
            strokeWidth="1.25"
            markerEnd="url(#bpFlowArrow)"
          />
        </g>

        {/* Interlocked Wireframe Sculpture */}
        <g filter="url(#bpMotionGlow)">
          <ellipse
            cx="87"
            cy="72"
            rx="44"
            ry="37"
            transform="rotate(-14 87 72)"
            fill="none"
            stroke="#6FB6FF"
            strokeWidth="8"
            strokeOpacity="0.24"
          />
          <ellipse
            cx="87"
            cy="72"
            rx="47.5"
            ry="40.5"
            transform="rotate(-14 87 72)"
            fill="none"
            stroke="#E6F4FF"
            strokeWidth="1.2"
          />
          <ellipse
            cx="87"
            cy="72"
            rx="40.5"
            ry="33.5"
            transform="rotate(-14 87 72)"
            fill="none"
            stroke="#8BC5FF"
            strokeWidth="0.85"
            strokeOpacity="0.78"
          />

          <ellipse
            cx="97"
            cy="76"
            rx="32"
            ry="20"
            transform="rotate(38 97 76)"
            fill="none"
            stroke="#7EC0FF"
            strokeWidth="6"
            strokeOpacity="0.26"
          />
          <ellipse
            cx="97"
            cy="76"
            rx="34.5"
            ry="22.5"
            transform="rotate(38 97 76)"
            fill="none"
            stroke="#F0F8FF"
            strokeWidth="1.1"
          />
          <ellipse
            cx="97"
            cy="76"
            rx="29.5"
            ry="17.5"
            transform="rotate(38 97 76)"
            fill="none"
            stroke="#8BC5FF"
            strokeWidth="0.8"
            strokeOpacity="0.75"
          />
        </g>
      </svg>

      <div className="mt-1.5 text-center">
        <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-[#CFE6FF]">
          Continuous Flow
        </p>
        <p className="mt-1 text-[8.5px] font-light uppercase tracking-[0.18em] text-[#7DA6D4]">
          Interconnect &nbsp;&middot;&nbsp; Support &nbsp;&middot;&nbsp; Grow
        </p>
      </div>
    </div>
  );
}

/**
 * Isometric Cutaway Cross-Section Detail (Section A-A)
 * depicting Outer Ring (t = 8 mm) and Inner Ring (t = 5 mm) chamfered profiles with CAD hatching.
 */
export function CrossSectionDetailDiagram() {
  return (
    <div className="flex flex-col items-center w-full">
      <svg
        viewBox="0 0 215 144"
        className="w-full max-w-[220px] h-auto overflow-visible"
        role="img"
        aria-label="Cross-section profile detail Section A-A: Outer Ring thickness 8 millimeters, Inner Ring thickness 5 millimeters"
      >
        <defs>
          <filter id="bpSectionGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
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
            <line x1="0" y1="0" x2="0" y2="5" stroke="#B7DCFF" strokeWidth="0.85" strokeOpacity="0.72" />
          </pattern>
          <linearGradient id="bpBodyFade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5AA4FF" stopOpacity="0.02" />
            <stop offset="55%" stopColor="#6FB4FF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#9ED2FF" stopOpacity="0.34" />
          </linearGradient>
        </defs>

        {/* ================= UPPER SECTION: OUTER RING (t = 8 mm) ================= */}
        <g filter="url(#bpSectionGlow)">
          {/* Curved sweeping top & side surface */}
          <path
            d="M 14 26 Q 78 14 134 29 L 116 47 Q 68 35 14 44 Z"
            fill="url(#bpBodyFade)"
            stroke="#A5D2FF"
            strokeWidth="0.95"
            strokeOpacity="0.85"
          />
          <path
            d="M 14 44 Q 68 35 116 47 L 116 74 Q 68 62 14 68 Z"
            fill="url(#bpBodyFade)"
            stroke="#82BCFA"
            strokeWidth="0.9"
            strokeOpacity="0.7"
          />
          {/* Subtle CAD longitudinal surface guides */}
          <path
            d="M 24 34 Q 76 24 125 38"
            fill="none"
            stroke="#9FD0FF"
            strokeWidth="0.55"
            strokeOpacity="0.45"
          />
          <path
            d="M 20 56 Q 70 48 116 60"
            fill="none"
            stroke="#85BDF8"
            strokeWidth="0.55"
            strokeOpacity="0.38"
          />
          {/* Hatched cut face (Section A-A, t = 8 mm) */}
          <path
            d="M 116 47 L 134 29 Q 138 30 138 35 L 138 54 Q 138 59 134 61 L 116 74 Z"
            fill="url(#bpCadHatch)"
            stroke="#EFF8FF"
            strokeWidth="1.25"
          />
        </g>

        {/* Dimension callout t = 8 mm */}
        <line x1="142" y1="30" x2="154" y2="30" stroke="#7EB1E6" strokeWidth="0.65" strokeOpacity="0.7" />
        <line x1="142" y1="60" x2="154" y2="60" stroke="#7EB1E6" strokeWidth="0.65" strokeOpacity="0.7" />
        <line x1="148" y1="31" x2="148" y2="59" stroke="#B6DAFF" strokeWidth="0.85" />
        <circle cx="148" cy="31" r="1.2" fill="#DDF0FF" />
        <circle cx="148" cy="59" r="1.2" fill="#DDF0FF" />
        <text
          x="160"
          y="48"
          fill="#D4EAFE"
          fontSize="9.5"
          letterSpacing="0.06em"
          fontWeight="300"
        >
          t = 8 mm
        </text>

        {/* ================= LOWER SECTION: INNER RING (t = 5 mm) ================= */}
        <g filter="url(#bpSectionGlow)">
          <path
            d="M 28 96 Q 78 82 128 94 L 116 105 Q 72 95 28 106 Z"
            fill="url(#bpBodyFade)"
            stroke="#A5D2FF"
            strokeWidth="0.9"
            strokeOpacity="0.82"
          />
          <path
            d="M 28 106 Q 72 95 116 105 L 116 122 Q 72 112 28 122 Z"
            fill="url(#bpBodyFade)"
            stroke="#82BCFA"
            strokeWidth="0.85"
            strokeOpacity="0.65"
          />
          {/* Hatched cut face (Section A-A, t = 5 mm) */}
          <path
            d="M 116 105 L 128 94 Q 131 95 131 99 L 131 111 Q 131 114 128 116 L 116 122 Z"
            fill="url(#bpCadHatch)"
            stroke="#EFF8FF"
            strokeWidth="1.2"
          />
        </g>

        {/* Dimension callout t = 5 mm */}
        <line x1="136" y1="95" x2="154" y2="95" stroke="#7EB1E6" strokeWidth="0.65" strokeOpacity="0.7" />
        <line x1="136" y1="115" x2="154" y2="115" stroke="#7EB1E6" strokeWidth="0.65" strokeOpacity="0.7" />
        <line x1="148" y1="96" x2="148" y2="114" stroke="#B6DAFF" strokeWidth="0.85" />
        <circle cx="148" cy="96" r="1.2" fill="#DDF0FF" />
        <circle cx="148" cy="114" r="1.2" fill="#DDF0FF" />
        <text
          x="160"
          y="108"
          fill="#D4EAFE"
          fontSize="9.5"
          letterSpacing="0.06em"
          fontWeight="300"
        >
          t = 5 mm
        </text>
      </svg>

      <p className="mt-1.5 text-[9.5px] font-normal uppercase tracking-[0.2em] text-[#A2C5E8] text-center">
        Ring Profile (Section A-A)
      </p>
    </div>
  );
}

/**
 * Minimal dual-ring CAD title-block monogram in the bottom-right footer corner.
 */
export function BlueprintEmblemMark() {
  return (
    <svg
      viewBox="0 0 44 24"
      className="w-9 h-5 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="12"
        r="8.5"
        fill="none"
        stroke="#B8DCFF"
        strokeWidth="1.05"
        strokeOpacity="0.82"
      />
      <circle
        cx="28"
        cy="12"
        r="8.5"
        fill="none"
        stroke="#8AC2FA"
        strokeWidth="1.05"
        strokeOpacity="0.72"
      />
    </svg>
  );
}
