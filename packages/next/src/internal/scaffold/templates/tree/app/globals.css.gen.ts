import type { ScaffoldOptions } from "../../../types";

export default function generateGlobalsCss(opts: ScaffoldOptions): string {
	const primary = opts.primaryColor ?? "#171717";
	const background = opts.backgroundColor ?? "#ffffff";

	return `
@import "tailwindcss";

:root {
  --background: ${primary};
  --foreground: ${background};
}

@theme inline {
  --color-primary: ${primary};
  --color-background: ${background};
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

	`;
}
