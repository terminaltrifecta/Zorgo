import { defineConfig } from "tsup";
import type { Plugin } from "esbuild";
import fs from "node:fs";
import path from "node:path";

// tsup compiles our TypeScript source into the shippable `dist/` folder (plain
// JS + type definitions). The config below defines four separate bundles:
// `index` (the browser SDK), `components` (UI), `slugs` (pure server-safe
// helpers), and `cli` (the scaffolding tool).

// Absolute path to the shared @zorgo code. Used by resolveShared() below.
const zorgoUniversal = path.resolve(__dirname, "../zorgo/universal");

// Turns a "@shared/..." import into a real file path on disk. The shared @zorgo
// code imports things via that alias, but esbuild doesn't know the alias, so we
// find the matching .ts/.tsx file ourselves.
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

// Teaches esbuild to follow "@shared/..." imports (using resolveShared above)
// while it bundles the shared @zorgo code. Without it, those imports fail.
const sharedAliasPlugin: Plugin = {
	name: "zorgo-shared-alias",
	setup(build) {
		build.onResolve({ filter: /^@shared(\/|$)/ }, (args) => ({
			path: resolveShared(args.path.replace(/^@shared/, "")),
		}));
	},
};

// Used only for the `components` bundle. Instead of copying @zorgo code (stores,
// logic) into that file, it redirects every "@zorgo/..." import to the package's
// own entry, "@zorgo/next". At runtime those imports resolve to the obfuscated
// `index` bundle — so the components file stays free of any sensitive code.
const zorgoToSelfPlugin: Plugin = {
	name: "zorgo-to-self",
	setup(build) {
		// The pure helpers live in their own server-safe subpaths, not the client
		// index — route them there so the rewritten import resolves to something
		// that actually exports them.
		const subpaths: [RegExp, string][] = [
			[/menuSlugs$/, "@zorgo/next/slugs"],
			[/menuUtils$/, "@zorgo/next/images"],
		];
		build.onResolve({ filter: /^@zorgo(\/|$)/ }, (args) => ({
			path: subpaths.find(([re]) => re.test(args.path))?.[1] ?? "@zorgo/next",
			external: true,
		}));
		// seo.ts is its own published entry. Inlining it here would drag its
		// @zorgo imports through the rewrite above and land them on "@zorgo/next",
		// which does not export them.
		build.onResolve({ filter: /^\.\.\/\.\.\/seo$/ }, () => ({
			path: "@zorgo/next/seo",
			external: true,
		}));
	},
};

// Used only by the `item-page` bundle. Its source imports the client half by
// relative path so TypeScript can type-check it, but bundling that file into a
// server entry would strip the client boundary (the "use client" banner is
// per-bundle). Rewriting the import to the published components subpath keeps it
// external, so it resolves to the client bundle at runtime.
const clientBoundaryPlugin: Plugin = {
	name: "zorgo-client-boundary",
	setup(build) {
		build.onResolve({ filter: /^\.\.\/client\// }, () => ({
			path: "@zorgo/next/components",
			external: true,
		}));
	},
};

// dts: inline @zorgo/universal declarations into the .d.ts (resolve). Without it
// tsup leaves them as `export * from "@zorgo/universal/..."`, which consumers
// can't resolve (that package is never published), breaking every re-exported
// hook/type. The paths mapping makes the dts compiler reach @zorgo through the
// real workspace path instead of the node_modules symlink — resolving through
// the symlink intermittently got interfaces.ts classified as an external-library
// file, which silently skips declaration emit and fails the build with
// `Error parsing: .../interfaces.ts` (~50% of runs).
const dts = {
	resolve: [/^@zorgo\//],
	compilerOptions: { baseUrl: ".", paths: { "@zorgo/*": ["../zorgo/*"] } },
};

export default defineConfig([
	{
		// The browser SDK: hooks, stores, and Form. `noExternal` inlines the shared
		// @zorgo code so consumers get one self-contained file.
		entry: { index: "src/index.ts" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		// Marks the bundle as a client component. Merging files drops the per-file
		// "use client" lines, so we add one back. (The publish build re-adds it
		// after obfuscation too, in scripts/obfuscate.ts.)
		banner: { js: '"use client";' },
		// React/Next/zustand come from the consumer's app — leave them out so their
		// bundler resolves them. (Bundling zustand also breaks Turbopack.)
		external: ["react", "react-dom", "next", "zustand", "lucide-react"],
		// no `clean` here: the configs in this array build in parallel, so a clean
		// tied to one of them races the others and deletes whichever .d.ts landed
		// first (it ate legal.d.ts / slugs.d.ts / cli.d.ts at random). The build
		// script wipes dist once up front instead.
		sourcemap: true,
		minify: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		// The UI components. Shipped un-obfuscated so the consumer's Tailwind can
		// read the class names inside (Tailwind can't see obfuscated/base64 strings).
		// scripts/obfuscate.ts deliberately skips this file; zorgoToSelfPlugin keeps
		// stores/logic out of it.
		entry: { components: "src/components/client/index.ts" },
		format: ["cjs", "esm"],
		dts,
		banner: { js: '"use client";' },
		external: ["react", "react-dom", "next", "zustand", "lucide-react", "@stripe/react-stripe-js"],
		sourcemap: true,
		esbuildPlugins: [zorgoToSelfPlugin],
	},
	{
		// Pure slug helpers, server-safe (no "use client", no Supabase). Built as
		// its own entry — not part of `index` — specifically so it never picks up
		// index's client banner and can be called from Server Components
		// (generateStaticParams, sitemap).
		entry: { slugs: "src/slugs.ts" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		// Item image URL resolution. Pure and server-safe, so the hero image can be
		// rendered in the /menu/[slug] Server Component (and land in the static
		// HTML) rather than in the client customization form.
		entry: { images: "src/images.ts" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		// The /menu/[slug] page body. A Server Component entry (no "use client"
		// banner) so the hero image and JSON-LD land in the static HTML; its
		// interactive half is imported from the components bundle, which
		// clientBoundaryPlugin keeps external so the client boundary survives.
		entry: { "item-page": "src/components/server/item-page.tsx" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		external: ["react", "react-dom", "next"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin, clientBoundaryPlugin],
	},
	{
		// The /order/[orderId] page body. Server Component entry (no "use client" banner):
		// it fetches the order itself (never statically — every render is a fresh
		// no-store request keyed by the link's token) and hands the result to the
		// client-side OrderPanel, which clientBoundaryPlugin keeps external so the
		// client boundary survives.
		entry: { "order-page": "src/components/server/order-page.tsx" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		external: ["react", "react-dom", "next"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin, clientBoundaryPlugin],
	},
	{
		// Privacy policy / terms of use: the shared copy plus the page shell that
		// renders it. Server-safe entry (no "use client" banner) so the text lands
		// in the static HTML; shipped un-obfuscated because the consumer's Tailwind
		// has to read the class names in LegalPage (see the site's globals.css
		// @source line).
		entry: { legal: "src/components/server/legal-entry.ts" },
		format: ["cjs", "esm"],
		dts,
		external: ["react", "react-dom", "next"],
		sourcemap: true,
	},
	{
		// SEO helpers (JSON-LD builders). Pure, server-safe — its own entry so it
		// never picks up index's "use client" banner and can run in prebuild/Node
		// and Server Components alike.
		entry: { seo: "src/seo.ts" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		// Server-only helpers: site-token exchange + the prebuild pipeline. Node
		// entry (fs/path, @next/env), no "use client" — imported by scripts and the
		// api/zorgo-token route, never the browser bundle. zod and @next/env come
		// from the consuming site (both pinned into every scaffold), so leave them
		// external rather than duplicating zod into this bundle.
		entry: { server: "src/server.ts" },
		format: ["cjs", "esm"],
		dts,
		noExternal: ["@zorgo"],
		// sharp is a dependency of the scaffolded site, not of this package, and is
		// imported dynamically so only a site that actually has item images to
		// encode ever loads it.
		external: ["react", "react-dom", "next", "@next/env", "zod", "sharp"],
		sourcemap: true,
		esbuildPlugins: [sharedAliasPlugin],
	},
	{
		// The scaffolding CLI — a Node tool, built separately from the browser SDK
		// so its Node-only code (e.g. __dirname shims) never leaks into the client
		// bundle and crashes in the browser. publicDir copies the scaffold templates.
		entry: { cli: "src/cli.ts" },
		format: ["cjs", "esm"],
		banner: { js: "#!/usr/bin/env node" },
		dts,
		noExternal: ["@zorgo"],
		external: ["react", "react-dom", "next"],
		sourcemap: true,
		minify: true,
		shims: true,
		publicDir: "src/internal/scaffold/templates",
		esbuildPlugins: [sharedAliasPlugin],
	},
]);
