/*
/tsup.config.ts

for generateing types based on
what is used in the package
*/

import { defineConfig } from "tsup";

export default defineConfig({
	entry: {
		index: "src/index.ts",
		cli: "src/cli.ts",
	},
	format: ["cjs", "esm"],
	dts: { resolve: true },
	clean: true,
	sourcemap: true,
});
