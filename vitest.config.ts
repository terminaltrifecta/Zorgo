import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: [
			{
				find: /^@zorgo\/(.+)$/,
				replacement: `${path.resolve(__dirname, "packages/zorgo")}/$1`,
			},
			{
				find: "@zorgo",
				replacement: path.resolve(
					__dirname,
					"packages/zorgo/universal/index.ts",
				),
			},
		],
	},
	test: {
		globals: false,
		setupFiles: ["./test/vitest.setup.ts"],
	},
});
