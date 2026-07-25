/**
 * Publishes @zorgo/next to npm.
 *
 * The workspace depends on the shared package under the name "@zorgo"
 * (devDependencies). That name is a bare scope, which npm rejects as an invalid
 * dependency name at publish time — but it's needed locally so pnpm creates the
 * node_modules/@zorgo symlink the build resolves against. Consumers never need
 * any devDependency, so we strip devDependencies from the manifest we ship,
 * publish, then restore the original file.
 *
 * Usage (from packages/next): pnpm release  [-- --otp=123456]
 * Extra args are forwarded to `pnpm publish`.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// The dts step intermittently skips declaration emit for an entry without
// failing the build (the interfaces.ts symlink flake) — 1.1.5 shipped without
// slugs.d.ts this way and broke every consumer's typecheck. Refuse to publish
// an incomplete dist.
const dtsEntries = ["index", "components", "slugs", "seo", "server"];
const missing = dtsEntries.flatMap((entry) =>
	[`${entry}.d.ts`, `${entry}.d.mts`].filter(
		(file) => !existsSync(join(root, "dist", file)),
	),
);
if (missing.length) {
	console.error(`dist is missing declarations: ${missing.join(", ")}. Re-run pnpm build.`);
	process.exit(1);
}

const pkgPath = join(root, "package.json");
const original = readFileSync(pkgPath, "utf8");
const pkg = JSON.parse(original);

// devDependencies are build-only and include the invalid "@zorgo" name; drop
// them from the published manifest.
delete pkg.devDependencies;

const extraArgs = process.argv.slice(2).join(" ");

writeFileSync(pkgPath, JSON.stringify(pkg, null, "\t") + "\n");
try {
	// --no-git-checks: version already bumped via changesets, tree may be dirty
	execSync(`pnpm publish --no-git-checks ${extraArgs}`.trim(), { stdio: "inherit" });
} finally {
	writeFileSync(pkgPath, original);
}
