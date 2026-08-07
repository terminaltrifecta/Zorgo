import path from "node:path";
import { defineConfig } from "vitest/config";

const zorgo = path.resolve(__dirname, "../../../../packages/zorgo");

export default defineConfig({
	// Same aliases as the root config: `@zorgo/backend/log` is a directory, which the
	// package's `./backend/*` → `./backend/*.ts` export map cannot reach.
	resolve: {
		alias: [
			{ find: /^@zorgo\/(.+)$/, replacement: `${zorgo}/$1` },
			{ find: "@zorgo", replacement: `${zorgo}/universal/index.ts` },
		],
	},
	test: {
		globals: false,
		include: ["src/**/*.test.ts"],
	},
});
