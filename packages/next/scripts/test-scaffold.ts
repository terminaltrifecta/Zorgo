import { execFileSync } from "child_process";
import { existsSync, readdirSync, rmSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const PKG_NAME = "@terminaltrifecta/next";
const TARBALL_PREFIX = "terminaltrifecta-next-";
const TMP = tmpdir();
const SCAFFOLD_DIR = join(TMP, "scaffold-test");

for (const file of readdirSync(TMP)) {
	if (file.startsWith(TARBALL_PREFIX) && file.endsWith(".tgz")) {
		unlinkSync(join(TMP, file));
	}
}

execFileSync("pnpm", ["pack", "--pack-destination", TMP], { stdio: "inherit" });

if (existsSync(SCAFFOLD_DIR)) {
	rmSync(SCAFFOLD_DIR, { recursive: true, force: true });
}

const tarball = readdirSync(TMP).find(
	(file) => file.startsWith(TARBALL_PREFIX) && file.endsWith(".tgz"),
);
if (!tarball) throw new Error("pnpm pack did not produce a tarball");

execFileSync("node", [join("dist", "cli.js"), SCAFFOLD_DIR, "test-app"], {
	stdio: "inherit",
});

execFileSync(
	"pnpm",
	["pkg", "set", `dependencies.${PKG_NAME}=file:${join(TMP, tarball)}`],
	{ cwd: SCAFFOLD_DIR, stdio: "inherit" },
);

execFileSync("pnpm", ["i"], { cwd: SCAFFOLD_DIR, stdio: "inherit" });
