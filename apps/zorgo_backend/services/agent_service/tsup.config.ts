import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/server.ts"],
	format: ["esm"],
	platform: "node",
	noExternal: ["@zorgo"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
