/**
 * Run this once after cloning the standalone zestia repo.
 * Rewrites workspace:* references to published @terminaltrifecta npm aliases
 * so pnpm install resolves from GitHub Packages instead of the monorepo.
 *
 * Usage: node scripts/prepare-standalone.mjs
 */

import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgPath = resolve(__dirname, "../package.json");

const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

const replacements = {
	"@zorgo": "npm:@terminaltrifecta/zorgo@^1.0.0",
	"@zorgo-website-core": "npm:@terminaltrifecta/zorgo-website-core@^1.0.0",
	"@config/typescript-config": "npm:@terminaltrifecta/typescript-config@^0.0.0",
	"@config/eslint-config": "npm:@terminaltrifecta/eslint-config@^0.0.0",
};

let changed = false;

for (const section of ["dependencies", "devDependencies"]) {
	if (!pkg[section]) continue;
	for (const [name, alias] of Object.entries(replacements)) {
		if (pkg[section][name]) {
			pkg[section][name] = alias;
			changed = true;
			console.log(`  ${section}.${name} → ${alias}`);
		}
	}
}

if (changed) {
	writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
	console.log("\nDone. Run: pnpm install");
} else {
	console.log("Nothing to change — already using published packages.");
}
