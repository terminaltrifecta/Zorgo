import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/index.ts"],
	format: ["cjs"],
	noExternal: ["@zorgo"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
