import type { ScaffoldOptions } from "../../../types";

export default function generateGlobalsCss(opts: ScaffoldOptions): string {
	const primary = opts.primaryColor ?? "#171717";
	const accent = "#9943E9";
	const background = opts.backgroundColor ?? "#ffffff";
	const foreground = "#0a0a0a";

	return `@import "tailwindcss";

:root {
  --background: ${background};
  --foreground: ${foreground};
  --primary: ${primary};
  --primary-foreground: #ffffff;
  --accent: ${accent};
  --accent-foreground: #ffffff;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}
`;
}
