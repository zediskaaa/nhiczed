import type { SculptureEdition } from "@/editions/types";

export interface DerivedCelebrationTheme {
  accentCoreHex: string;
  accentBrightHex: string;
  accentDeepHex: string;
  /** Semi-transparent glass panel background letting the 3D scene show through cleanly. */
  glassSurfaceBg: string;
  /** Thin dynamically colored metallic border. */
  borderColor: string;
  /** Subtle top-edge directional metallic reflection along the glass rim. */
  rimHighlightGradient: string;
  /** Soft restrained ambient halo derived from the active material edition. */
  ambientHaloRadial: string;
  /** Layered dark + edition-tinted depth shadow. */
  layeredShadow: string;
  /** Sculpted metallic multi-stop gradient for the monumental milestone number (14th / 2nd). */
  numeralGradientCss: string;
  /** Specular sweep sheen color crossing the milestone number. */
  numeralSweepColor: string;
  /** Edition-harmonized typography highlight color (WCAG AA readable on dark obsidian). */
  overlineColor: string;
  /** Subtle horizontal rule / separator accent. */
  dividerGradient: string;
  /** Material-inspired Celebrate Again button styling. */
  buttonBg: string;
  buttonHoverBg: string;
  buttonBorder: string;
  buttonHoverBorder: string;
  buttonGlow: string;
  /** Close button hover halo color. */
  closeHoverBg: string;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [198, 205, 210];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, "0");
  return `#${clampByte(r)}${clampByte(g)}${clampByte(b)}`.toUpperCase();
}

function liftLuminanceForDarkUI(
  hex: string,
  minPerceivedLuma: number
): string {
  const [r, g, b] = parseHexRgb(hex);
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (luma >= minPerceivedLuma) return hex;
  const boost = (minPerceivedLuma - luma) / Math.max(0.05, 1 - luma);
  return rgbToHex(
    r + (242 - r) * boost,
    g + (245 - g) * boost,
    b + (248 - b) * boost
  );
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Single source of truth for synchronizing Celebration UI colors, glass tints,
 * metallic numeral shading, borders, lighting, and button materials with the
 * active evolved 3D sculpture edition while preserving dark-mode contrast.
 */
export function deriveCelebrationTheme(
  edition?: SculptureEdition | null
): DerivedCelebrationTheme {
  const rawPrimary = edition?.primaryMaterial?.color ?? "#BCC5CB";
  const rawSecondary = edition?.secondaryMaterial?.color ?? "#879299";
  const rawSheen =
    edition?.primaryMaterial?.attenuationOrSheenColor ?? "#F0F2F4";
  const rawEdge = edition?.evolutionEdgeColor ?? "#E3EAF0";

  // Lift dark obsidian/carbon editions softly so typography, borders, and numbers stay crisp
  const accentCoreHex = liftLuminanceForDarkUI(rawPrimary, 0.56);
  const accentBrightHex = liftLuminanceForDarkUI(rawSheen, 0.88);
  const accentDeepHex = liftLuminanceForDarkUI(rawSecondary, 0.36);
  const accentEdgeHex = liftLuminanceForDarkUI(rawEdge, 0.72);

  return {
    accentCoreHex,
    accentBrightHex,
    accentDeepHex,
    glassSurfaceBg: `linear-gradient(155deg, ${rgba(rawPrimary, 0.14)} 0%, rgba(12, 15, 19, 0.66) 44%, ${rgba(rawSecondary, 0.12)} 100%)`,
    borderColor: rgba(accentEdgeHex, 0.28),
    rimHighlightGradient: `linear-gradient(90deg, transparent 8%, ${rgba(accentBrightHex, 0.52)} 50%, transparent 92%)`,
    ambientHaloRadial: `radial-gradient(ellipse 68% 58% at 50% 24%, ${rgba(accentCoreHex, 0.22)} 0%, ${rgba(rawSecondary, 0.08)} 48%, transparent 78%)`,
    layeredShadow: `0 36px 100px -16px rgba(0, 0, 0, 0.84), 0 0 64px -22px ${rgba(accentCoreHex, 0.28)}, inset 0 1px 0 ${rgba(accentBrightHex, 0.22)}`,
    numeralGradientCss: `linear-gradient(168deg, ${accentBrightHex} 0%, ${accentCoreHex} 46%, ${accentBrightHex} 66%, ${accentDeepHex} 100%)`,
    numeralSweepColor: rgba(accentBrightHex, 0.92),
    overlineColor: accentEdgeHex,
    dividerGradient: `linear-gradient(90deg, transparent 0%, ${rgba(accentEdgeHex, 0.4)} 50%, transparent 100%)`,
    buttonBg: `linear-gradient(145deg, ${rgba(accentCoreHex, 0.18)} 0%, rgba(16, 20, 24, 0.56) 100%)`,
    buttonHoverBg: `linear-gradient(145deg, ${rgba(accentCoreHex, 0.3)} 0%, rgba(28, 34, 40, 0.68) 100%)`,
    buttonBorder: rgba(accentEdgeHex, 0.36),
    buttonHoverBorder: rgba(accentBrightHex, 0.66),
    buttonGlow: `0 12px 34px -8px ${rgba(accentCoreHex, 0.34)}`,
    closeHoverBg: rgba(accentCoreHex, 0.16),
  };
}
