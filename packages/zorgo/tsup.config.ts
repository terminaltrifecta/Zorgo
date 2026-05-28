import { defineConfig } from "tsup";

export default defineConfig({
	// Only build the universal (web-compatible) entry.
	// native/ and backend/ entries contain React Native and Node-only code
	// that the design team doesn't need and can't run in a browser.
	entry: {
		"universal/index": "universal/index.ts",
	},
	format: ["cjs", "esm"],
	// resolve: true inlines external type references (e.g. immer) into the
	// .d.ts output so consumers don't need those packages installed.
	dts: { resolve: true },
	clean: true,
	sourcemap: true,
	external: [
		"react",
		"react-dom",
		"@supabase/supabase-js",
		"@supabase/ssr",
		"zod",
		"zustand",
		"date-fns",
		"date-fns-tz",
		"uuid",
	],
});
