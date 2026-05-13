import type { Config } from "tailwindcss";

/** IDE-only: Tailwind CSS IntelliSense for `packages/*` and `apps/*`. Each app still builds with its own config. */
const config: Config = {
	content: [
		"./packages/**/*.{js,ts,jsx,tsx,mdx}",
		"./apps/**/*.{js,ts,jsx,tsx,mdx}",
	],
};

export default config;
