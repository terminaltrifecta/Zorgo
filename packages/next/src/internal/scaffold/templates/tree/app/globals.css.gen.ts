import type { ScaffoldOptions } from "../../../types";

/**
 * Placeholder globals.css written at scaffold time.
 * scripts/prebuild.ts overwrites this with real branding on every dev/build.
 */
export default function generateGlobalsCss(_opts: ScaffoldOptions): string {
	return `@import "tailwindcss";
@import "@zorgo/next/styles.css";

:root {
  --background: #ffffff;
  --background-elevated: #ffffff;
  --background-recessed: #ffffff;
  --foreground: #000000;
  --primary: #000000;
  --primary-foreground: #ffffff;
  --accent: #000000;
  --accent-foreground: #ffffff;
  --font-sans: sans-serif;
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
