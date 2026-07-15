import { defineConfig } from "tsup";

// index (browser-facing client SDK) and cli (Node-only scaffolding tool) are built
// separately so cli's node shims (__dirname via fileURLToPath) never leak into the
// client bundle — a shared build previously let cli's fileURLToPath call reach
// index.mjs and crash in the browser, where Node's "url" module isn't available
export default defineConfig([
	{
		entry: { index: "src/index.ts" },
		format: ["cjs", "esm"],
		dts: true,
		noExternal: ["@zorgo"],
		// zustand ships real CJS files that `require("react")` internally; bundling
		// them makes esbuild preserve that as a runtime require (since react stays
		// external), which Turbopack can't statically resolve in the client bundle
		// ("dynamic usage of require is not supported"). Keeping zustand external
		// lets the consumer's own bundler resolve it normally, like react itself.
		external: ["react", "react-dom", "next", "zustand"],
		clean: true,
		sourcemap: true,
		minify: true,
	},
	{
		entry: { cli: "src/cli.ts" },
		format: ["cjs", "esm"],
		dts: true,
		noExternal: ["@zorgo"],
		external: ["react", "react-dom", "next"],
		sourcemap: true,
		minify: true,
		shims: true,
		publicDir: "src/internal/scaffold/templates",
	},
]);
