import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/server.ts"],
	format: ["esm"],
	noExternal: ["@zorgo"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
