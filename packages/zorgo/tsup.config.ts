import { defineConfig } from "tsup";

export default defineConfig({
	// Only build the universal (web-compatible) entry.
	// native/ and backend/ entries contain React Native and Node-only code
	// that the design team doesn't need and can't run in a browser.
	entry: {
		"universal/index": "universal/index.ts",
	},
	format: ["cjs", "esm"],
	// No .d.ts by default — every in-monorepo consumer resolves @zorgo via the
	// "main"/"types" fields straight to source (workspace:*), so turbo's ^build
	// graph forces this on every unrelated deploy for no reason. The dist/.d.ts
	// output is only read by the one-off GitHub Packages publish flow
	// (publish:zorgo), which runs `build:publish` instead — see that script.
	dts: false,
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
