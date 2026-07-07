import { defineConfig } from "tsup";

export default defineConfig({
	entry: {
		index: "src/index.ts",
		cli: "src/cli.ts",
	},
	format: ["cjs", "esm"],
	dts: true,
	noExternal: ["@zorgo"],
	clean: true,
	sourcemap: true,
	minify: true,
	shims: true,
	publicDir: "src/internal/scaffold/templates",
});
