import { defineConfig } from "tsup";

export default defineConfig([
	{
		entry: ["src/server.ts"],
		format: ["cjs"],
		noExternal: ["@zorgo"],
		clean: true,
		outDir: "./dist",
		splitting: false,
		sourcemap: true,
		bundle: true,
	},

	{
		entry: ["src/workers/runMessagingWorkers.ts"],
		format: ["esm"],
		target: "node18",
		platform: "node",
		noExternal: ["@zorgo"],
		clean: false,
		outDir: "./dist",
		splitting: false,
		sourcemap: true,
		bundle: true,
	},
]);