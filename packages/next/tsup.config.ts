import { defineConfig } from "tsup";
import type { Plugin } from "esbuild";
import fs from "node:fs";
import path from "node:path";

// The @zorgo sources we bundle (noExternal below) use the "@shared/*" path alias
// defined in packages/zorgo/tsconfig.json. esbuild only reads this package's
// tsconfig, so it can't resolve those imports on its own — this plugin replays
// that alias so the referenced code gets bundled inline.
const zorgoUniversal = path.resolve(__dirname, "../zorgo/universal");

const resolveShared = (subpath: string): string => {
	const base =
		subpath === "" ? path.join(zorgoUniversal, "index") : path.join(zorgoUniversal, subpath);
	const candidates = [
		`${base}.ts`,
		`${base}.tsx`,
		`${base}.js`,
		path.join(base, "index.ts"),
		path.join(base, "index.tsx"),
	];
	const match = candidates.find((candidate) => fs.existsSync(candidate));
	if (!match) throw new Error(`[tsup] cannot resolve "@shared${subpath}"`);
	return match;
};

const sharedAliasPlugin: Plugin = {
	name: "zorgo-shared-alias",
	setup(build) {
		build.onResolve({ filter: /^@shared(\/|$)/ }, (args) => ({
			path: resolveShared(args.path.replace(/^@shared/, "")),
		}));
	},
};

// index (browser-facing client SDK) and cli (Node-only scaffolding tool) are built
// separately so cli's node shims (__dirname via fileURLToPath) never leak into the
// client bundle — a shared build previously let cli's fileURLToPath call reach
// index.mjs and crash in the browser, where Node's "url" module isn't available
export default defineConfig([
	{
		entry: { index: "src/index.ts" },
		format: ["cjs", "esm"],
		dts: true,
		noExternal: ["@zorgo"],
		// zustand ships real CJS files that `require("react")` internally; bundling
		// them makes esbuild preserve that as a runtime require (since react stays
		// external), which Turbopack can't statically resolve in the client bundle
		// ("dynamic usage of require is not supported"). Keeping zustand external
		// lets the consumer's own bundler resolve it normally, like react itself.
		external: ["react", "react-dom", "next", "zustand", "lucide-react"],
		clean: true,
		sourcemap: true,
		minify: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		entry: { cli: "src/cli.ts" },
		format: ["cjs", "esm"],
		dts: true,
		noExternal: ["@zorgo"],
		external: ["react", "react-dom", "next"],
		sourcemap: true,
		minify: true,
		shims: true,
		publicDir: "src/internal/scaffold/templates",
		esbuildPlugins: [sharedAliasPlugin],
	},
]);
