import { defineConfig } from "tsup";

export default defineConfig({
	entry: { index: "src/index.ts" },
	format: ["cjs", "esm"],
	dts: true,
	clean: true,
	sourcemap: true,
	// Bundle @zorgo universal utilities directly into this package's output so
	// the published artifact has no workspace dependency chain.
	noExternal: ["@zorgo"],
	external: [
		"react",
		"react-dom",
		"next",
		"@stripe/stripe-js",
		"@stripe/react-stripe-js",
		"iconoir-react",
		"gsap",
		"@supabase/supabase-js",
		"@supabase/ssr",
		"zod",
		"zustand",
		"date-fns",
		"date-fns-tz",
		"clsx",
		"tailwind-merge",
		"uuid",
	],
});
