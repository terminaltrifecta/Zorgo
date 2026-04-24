/**
 * Publishes a package to GitHub Packages under its publishConfig.name.
 *
 * The internal workspace name (e.g. "@zorgo") is not a valid npm scoped
 * package name, so npm rejects it before publishConfig.name can be applied.
 * This script temporarily patches package.json — merging publishConfig fields
 * into the top-level — publishes, then restores the original file.
 *
 * Usage (from repo root):
 *   node scripts/publish-package.mjs <path-to-package-dir>
 *
 * Requires GITHUB_TOKEN env var (PAT with write:packages scope).
 * The root .npmrc already wires up the @terminaltrifecta registry.
 */

import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { execSync } from "child_process";

const dir = process.argv[2];
if (!dir) {
	console.error("Usage: node scripts/publish-package.mjs <package-dir>");
	process.exit(1);
}

if (!process.env.GITHUB_TOKEN) {
	console.error("Error: GITHUB_TOKEN is not set.");
	console.error("Export a PAT with write:packages scope before publishing.");
	process.exit(1);
}

const pkgPath = resolve(dir, "package.json");
const raw = readFileSync(pkgPath, "utf8");
const pkg = JSON.parse(raw);

const { publishConfig, ...rest } = pkg;

if (!publishConfig?.name) {
	console.error(`No publishConfig.name found in ${pkgPath}`);
	process.exit(1);
}

// Merge publishConfig fields (name, exports, etc.) into the top-level package,
// then strip publishConfig so the registry copy is clean.
const patched = {
	...rest,
	...publishConfig,
};

console.log(`\nPublishing ${pkg.name}@${pkg.version} as ${publishConfig.name}...\n`);
writeFileSync(pkgPath, JSON.stringify(patched, null, "\t") + "\n");

try {
	execSync("pnpm publish --no-git-checks", {
		cwd: resolve(dir),
		stdio: "inherit",
		env: { ...process.env },
	});
} finally {
	writeFileSync(pkgPath, raw);
	console.log(`\nRestored ${pkgPath}`);
}
