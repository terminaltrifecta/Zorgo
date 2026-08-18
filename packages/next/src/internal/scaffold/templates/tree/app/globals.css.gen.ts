import type { ScaffoldOptions } from "../../../types";

/** Keep in sync with scripts/prebuild.ts HARDCODED_BRANDING until DB branding lands. */
const HARDCODED_BRANDING = {
	backgroundBase: "#F5F5F5",
	primary: "#3264FF",
	accent: "#9664FF",
	fontFamily: "Inter",
};

const FONT_ON_LIGHT = "#0a0a0a";
const FONT_ON_DARK = "#f5f5f5";
/** Channel delta toward white (elevated) / black (recessed). */
const BACKGROUND_SURFACE_DELTA = 15;

function parseHexRgb(
	background: string,
): { r: number; g: number; b: number } | null {
	const hex = background.trim().replace(/^#/, "");
	const full =
		hex.length === 3
			? hex
					.split("")
					.map((c) => c + c)
					.join("")
			: hex;
	if (full.length !== 6 || Number.isNaN(Number.parseInt(full, 16))) {
		return null;
	}
	return {
		r: Number.parseInt(full.slice(0, 2), 16),
		g: Number.parseInt(full.slice(2, 4), 16),
		b: Number.parseInt(full.slice(4, 6), 16),
	};
}

function toHex({ r, g, b }: { r: number; g: number; b: number }): string {
	return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function deriveFontColor(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return FONT_ON_LIGHT;
	const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
	return luminance > 0.5 ? FONT_ON_LIGHT : FONT_ON_DARK;
}

function deriveElevatedBackground(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return background;
	return toHex({
		r: Math.min(255, rgb.r + BACKGROUND_SURFACE_DELTA),
		g: Math.min(255, rgb.g + BACKGROUND_SURFACE_DELTA),
		b: Math.min(255, rgb.b + BACKGROUND_SURFACE_DELTA),
	});
}

function deriveRecessedBackground(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return background;
	return toHex({
		r: Math.max(0, rgb.r - BACKGROUND_SURFACE_DELTA),
		g: Math.max(0, rgb.g - BACKGROUND_SURFACE_DELTA),
		b: Math.max(0, rgb.b - BACKGROUND_SURFACE_DELTA),
	});
}

export default function generateGlobalsCss(_opts: ScaffoldOptions): string {
	const branding = HARDCODED_BRANDING;
	const fontFamilyParam = branding.fontFamily.replace(/ /g, "+");
	const foreground = deriveFontColor(branding.backgroundBase);
	const primaryForeground = deriveFontColor(branding.primary);
	const accentForeground = deriveFontColor(branding.accent);
	const backgroundElevated = deriveElevatedBackground(branding.backgroundBase);
	const backgroundRecessed = deriveRecessedBackground(branding.backgroundBase);

	return `@import url("https://fonts.googleapis.com/css2?family=${fontFamilyParam}:wght@400;700&display=swap");
@import "tailwindcss";
/* Tailwind v4 skips node_modules; @zorgo/next ships un-obfuscated components so
   their class names are scannable here. */
@source "../node_modules/@zorgo/next/dist/components.mjs";
@source "../node_modules/@zorgo/next/dist/item-page.mjs";
@source "../node_modules/@zorgo/next/dist/legal.mjs";

:root {
  --background: ${branding.backgroundBase};
  --background-elevated: ${backgroundElevated};
  --background-recessed: ${backgroundRecessed};
  --foreground: ${foreground};
  --primary: ${branding.primary};
  --primary-foreground: ${primaryForeground};
  --accent: ${branding.accent};
  --accent-foreground: ${accentForeground};
  --font-sans: "${branding.fontFamily}", sans-serif;
}

@theme inline {
  --color-background: var(--background);
  --color-background-elevated: var(--background-elevated);
  --color-background-recessed: var(--background-recessed);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --font-sans: var(--font-sans);
}

@layer base {
  button,
  [type="button"],
  [type="submit"],
  [type="reset"] {
    cursor: pointer;
  }

  button:disabled,
  [type="button"]:disabled,
  [type="submit"]:disabled,
  [type="reset"]:disabled {
    cursor: not-allowed;
  }
}
`;
}
