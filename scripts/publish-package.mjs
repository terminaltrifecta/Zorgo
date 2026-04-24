/**
 * Publishes a package to GitHub Packages under its publishConfig.name.
 * Temporarily patches package.json name → publishConfig.name, publishes,
 * then restores the original name. This handles the case where the internal
 * workspace name is not a valid npm scoped package name (e.g. "@zorgo").
 *
 * Usage: node scripts/publish-package.mjs <path-to-package-dir>
 */

import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { execSync } from "child_process";

const dir = process.argv[2];
if (!dir) {
	console.error("Usage: node scripts/publish-package.mjs <package-dir>");
	process.exit(1);
}

const pkgPath = resolve(dir, "package.json");
const raw = readFileSync(pkgPath, "utf8");
const pkg = JSON.parse(raw);

const publishName = pkg.publishConfig?.name;
if (!publishName) {
	console.error(`No publishConfig.name found in ${pkgPath}`);
	process.exit(1);
}

console.log(`Publishing ${pkg.name} as ${publishName}...`);

// Patch name temporarily
const patched = { ...pkg, name: publishName };
writeFileSync(pkgPath, JSON.stringify(patched, null, 2) + "\n");

try {
	execSync("pnpm publish --no-git-checks", {
		cwd: resolve(dir),
		stdio: "inherit",
		env: { ...process.env },
	});
} finally {
	// Always restore the original package.json, even if publish fails
	writeFileSync(pkgPath, raw);
	console.log(`Restored ${pkgPath}`);
}
