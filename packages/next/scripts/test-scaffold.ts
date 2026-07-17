import { Environments } from "@zorgo/universal/constants";
import { execFileSync } from "child_process";
import { existsSync, readdirSync, rmSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const PKG_NAME = "@zorgo/next";
const TARBALL_PREFIX = "zorgo-next-";
const TMP = tmpdir();
const SCAFFOLD_DIR = join(TMP, "scaffold-test");

for (const file of readdirSync(TMP)) {
	if (file.startsWith(TARBALL_PREFIX) && file.endsWith(".tgz")) {
		unlinkSync(join(TMP, file));
	}
}

const pnpmOpts = { stdio: "inherit" as const, shell: true };

execFileSync("pnpm", ["pack", "--pack-destination", TMP], pnpmOpts);

if (existsSync(SCAFFOLD_DIR)) {
	for (const entry of readdirSync(SCAFFOLD_DIR)) {
		rmSync(join(SCAFFOLD_DIR, entry), { recursive: true, force: true });
	}
}

const tarball = readdirSync(TMP).find(
	(file) => file.startsWith(TARBALL_PREFIX) && file.endsWith(".tgz"),
);
if (!tarball) throw new Error("pnpm pack did not produce a tarball");

const { TEST_SCAFFOLD_STRIPE_KEY, TEST_SCAFFOLD_WEBSITE_SECRET } = process.env;
if (!TEST_SCAFFOLD_STRIPE_KEY || !TEST_SCAFFOLD_WEBSITE_SECRET) {
	throw new Error(
		"[scripts/test-scaffold]: set TEST_SCAFFOLD_STRIPE_KEY and TEST_SCAFFOLD_WEBSITE_SECRET in .env!",
	);
}

// uses flags to inject environment variables from ./.env
execFileSync(
	"node",
	[
		join("dist", "cli.js"),
		SCAFFOLD_DIR,
		"--project-url", "https://some-website.com",
		"--project-name", "quick-generated-site",
		"--environment", Environments.Development,
		"--stripe-key", TEST_SCAFFOLD_STRIPE_KEY,
		"--website-secret", TEST_SCAFFOLD_WEBSITE_SECRET,
		"--non-interactive",
	],
	{ stdio: "inherit" },
);

execFileSync(
	"pnpm",
	["pkg", "set", `dependencies.${PKG_NAME}=file:${join(TMP, tarball)}`],
	{ ...pnpmOpts, cwd: SCAFFOLD_DIR },
);

execFileSync("pnpm", ["i"], { ...pnpmOpts, cwd: SCAFFOLD_DIR });
