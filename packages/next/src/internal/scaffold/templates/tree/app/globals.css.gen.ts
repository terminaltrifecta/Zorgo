import type { ScaffoldOptions } from "../../../types";

/** Keep in sync with scripts/prebuild.ts HARDCODED_BRANDING until DB branding lands. */
const HARDCODED_BRANDING = {
	backgroundBase: "#F5F5F5",
	backgroundElevated: "#FFFFFF",
	backgroundRecessed: "#E6E6E6",
	primary: "#3264FF",
	accent: "#9664FF",
	fontFamily: "Inter",
};

const FONT_ON_LIGHT = "#0a0a0a";
const FONT_ON_DARK = "#f5f5f5";

function deriveFontColor(background: string): string {
	const hex = background.trim().replace(/^#/, "");
	const full =
		hex.length === 3
			? hex
					.split("")
					.map((c) => c + c)
					.join("")
			: hex;
	if (full.length !== 6 || Number.isNaN(Number.parseInt(full, 16))) {
		return FONT_ON_LIGHT;
	}
	const r = Number.parseInt(full.slice(0, 2), 16);
	const g = Number.parseInt(full.slice(2, 4), 16);
	const b = Number.parseInt(full.slice(4, 6), 16);
	const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
	return luminance > 0.5 ? FONT_ON_LIGHT : FONT_ON_DARK;
}

export default function generateGlobalsCss(_opts: ScaffoldOptions): string {
	const branding = HARDCODED_BRANDING;
	const fontFamilyParam = branding.fontFamily.replace(/ /g, "+");
	const foreground = deriveFontColor(branding.backgroundBase);
	const primaryForeground = deriveFontColor(branding.primary);
	const accentForeground = deriveFontColor(branding.accent);

	return `@import url("https://fonts.googleapis.com/css2?family=${fontFamilyParam}:wght@400;700&display=swap");
@import "tailwindcss";

:root {
  --background: ${branding.backgroundBase};
  --background-elevated: ${branding.backgroundElevated};
  --background-recessed: ${branding.backgroundRecessed};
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
`;
}
