import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/server.ts", "src/workers/runMessagingWorkers.ts"],
	format: ["cjs"],
	noExternal: ["@zorgo"],
	external: ["pg-boss"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
