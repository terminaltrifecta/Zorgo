import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/server.ts"],
	format: ["cjs"],
	// @ai-sdk/* and ai are ESM-only (no CJS export condition). Since the build
	// output is CJS, they must be inlined here rather than left as external
	// require() calls, which would crash at runtime with ERR_REQUIRE_ESM.
	noExternal: ["@zorgo", "ai", /^@ai-sdk\//],
	clean: true,
	outDir: "./dist",
	splitting: false,
	sourcemap: true,
	bundle: true,
});
