"use client";

import type { GuessSwatchOption } from "@/guess/types";

interface MaterialSwatchOrbProps {
  option: GuessSwatchOption;
  /** Diameter in pixels (default 62px for primary guessing swatches; 20px for result preview). */
  size?: number;
  isHovered?: boolean;
  isSelected?: boolean;
  /** True briefly right after Confirm is pressed for a restrained tactile confirmation sheen. */
  isConfirmedPulse?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(198, 205, 210, ${alpha})`;
  const n = Number.parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Miniature Luxury Metallic Material Sample Orb
 * ----------------------------------------------------------------------------
 * Layered 3D-shaded spherical swatch reflecting the real metallic albedo,
 * secondary shadow alloy, specular clearcoat highlight, curved studio crescent
 * bounce, and subtle thin-film iridescence of a SculptureEdition.
 */
export function MaterialSwatchOrb({
  option,
  size = 62,
  isHovered = false,
  isSelected = false,
  isConfirmedPulse = false,
}: MaterialSwatchOrbProps) {
  const specIntensity = Math.min(
    0.88,
    0.46 + (1 - option.roughness) * 0.28 + option.clearcoat * 0.14
  );
  const crescentAlpha = Math.min(0.62, 0.34 + option.metalness * 0.22);
  const hasIridescence = option.iridescence >= 0.32;

  // Base 3D sphere shading + lower-right studio rim bounce + top-left softbox specular
  const sphereBackground = [
    `radial-gradient(ellipse 36% 24% at 31% 22%, rgba(255, 255, 255, ${specIntensity.toFixed(2)}) 0%, rgba(255, 255, 255, 0) 74%)`,
    `radial-gradient(ellipse 68% 40% at 70% 80%, ${hexToRgba(option.edgeHex, crescentAlpha)} 0%, rgba(0, 0, 0, 0) 68%)`,
    `radial-gradient(circle at 31% 26%, ${option.sheenHex} 0%, ${option.primaryHex} 41%, ${option.secondaryHex} 76%, #0B0E11 100%)`,
  ].join(", ");

  const outerShadow = isSelected
    ? `0 10px 26px rgba(0, 0, 0, 0.62), 0 0 22px ${hexToRgba(option.edgeHex, isConfirmedPulse ? 0.44 : 0.28)}, inset 0 1px 1px rgba(255, 255, 255, 0.36), inset 0 -2px 6px rgba(0, 0, 0, 0.48)`
    : isHovered
      ? `0 12px 24px rgba(0, 0, 0, 0.58), 0 0 14px ${hexToRgba(option.edgeHex, 0.16)}, inset 0 1px 1px rgba(255, 255, 255, 0.32), inset 0 -2px 5px rgba(0, 0, 0, 0.44)`
      : `0 8px 18px rgba(0, 0, 0, 0.52), inset 0 1px 1px rgba(255, 255, 255, 0.24), inset 0 -2px 5px rgba(0, 0, 0, 0.46)`;

  return (
    <span
      aria-hidden="true"
      className="relative inline-block rounded-full overflow-hidden shrink-0 transition-shadow duration-400"
      style={{
        width: size,
        height: size,
        background: sphereBackground,
        boxShadow: outerShadow,
        border: `1px solid ${
          isSelected
            ? hexToRgba(option.sheenHex, 0.58)
            : isHovered
              ? "rgba(240, 242, 244, 0.34)"
              : "rgba(240, 242, 244, 0.16)"
        }`,
      }}
    >
      {/* Subtle thin-film pearlescent/dichroic micro-sheen for iridescent & pearl finishes */}
      {hasIridescence ? (
        <span
          className="pointer-events-none absolute inset-0 rounded-full opacity-35 mix-blend-screen"
          style={{
            background: `conic-gradient(from 140deg at 52% 48%, transparent 0deg, ${hexToRgba(option.sheenHex, 0.55)} 70deg, ${hexToRgba(option.edgeHex, 0.45)} 155deg, transparent 245deg, ${hexToRgba(option.primaryHex, 0.35)} 320deg, transparent 360deg)`,
          }}
        />
      ) : null}

      {/* Fine brushed micro-reflection streak that sweeps gently across on hover or confirmation */}
      <span
        className="pointer-events-none absolute inset-[-20%] transition-transform duration-700"
        style={{
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          background:
            "linear-gradient(122deg, transparent 34%, rgba(255, 255, 255, 0.34) 49%, rgba(255, 255, 255, 0.08) 56%, transparent 68%)",
          transform:
            isConfirmedPulse || isHovered
              ? "translateX(28%) translateY(14%)"
              : "translateX(-62%) translateY(-28%)",
          opacity: isConfirmedPulse ? 0.95 : isHovered ? 0.78 : 0.25,
        }}
      />

      {/* Precision dark inner vignette bezel for true optical spherical curvature */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          boxShadow: "inset 0 0 8px rgba(4, 6, 8, 0.45)",
        }}
      />
    </span>
  );
}
