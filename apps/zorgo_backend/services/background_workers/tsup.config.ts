import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/index.ts"],
	format: ["cjs"],
	noExternal: ["@zorgo", "@ai-sdk/google", "ai"],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
