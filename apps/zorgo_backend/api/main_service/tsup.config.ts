import { defineConfig } from "tsup";

export default defineConfig([
	// server: keep CJS if you want
	{
		entry: ["src/server.ts"],
		format: ["cjs"],
		noExternal: ["@zorgo"],
		clean: true,
		outDir: "./dist",
		splitting: false,
		sourcemap: true,
		bundle: true,
		target: "node18",
		platform: "node",
	},

	// worker: build as ESM + .mjs
	{
		entry: ["src/workers/runMessagingWorkers.ts"],
		format: ["esm"],
		noExternal: ["@zorgo"],
		clean: false,
		outDir: "./dist",
		splitting: false,
		sourcemap: true,
		bundle: true,
		target: "node18",
		platform: "node",

		// critical: do NOT externalize pg-boss here
		external: [],

		// critical: ensure actual .mjs file exists
		outExtension() {
			return { js: ".mjs" };
		},
	},
]);