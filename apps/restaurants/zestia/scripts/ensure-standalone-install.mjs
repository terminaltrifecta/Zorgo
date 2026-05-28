import { existsSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const cwd = process.cwd();
const localNodeModules = resolve(cwd, "node_modules");
const localNextPkg = resolve(localNodeModules, "next", "package.json");

function fail(message) {
	console.error(message);
	process.exit(1);
}

if (!existsSync(localNodeModules)) {
	fail(
		[
			"Standalone dependencies are not installed for Zestia.",
			"",
			"Run this from the app directory:",
			"  pnpm install --ignore-workspace",
			"",
			"This app is configured to ignore the monorepo workspace when installed locally.",
		].join("\n"),
	);
}

if (!existsSync(localNextPkg)) {
	fail(
		[
			"Next.js is missing from the local standalone install for Zestia.",
			"",
			"Run this from the app directory:",
			"  pnpm install --ignore-workspace",
		].join("\n"),
	);
}

const resolvedNextPkg = realpathSync(localNextPkg);
const resolvedNodeModules = realpathSync(localNodeModules);

if (!resolvedNextPkg.startsWith(`${resolvedNodeModules}/`)) {
	fail(
		[
			"Zestia is resolving Next.js from outside this app.",
			"",
			`Resolved next: ${resolvedNextPkg}`,
			`Expected under: ${resolvedNodeModules}`,
			"",
			"This causes the OpenNext/Next.js runtime mismatch that breaks `pnpm dev`.",
			"",
			"Fix it by reinstalling from this app directory:",
			"  pnpm install --ignore-workspace",
		].join("\n"),
	);
}
