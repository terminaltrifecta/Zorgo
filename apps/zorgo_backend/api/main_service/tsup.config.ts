import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/server.ts", "src/workers/runMessagingWorkers.ts", "src/workers/runInventoryWorkers.ts"],
	format: ["cjs"],
	noExternal: ["@zorgo"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
