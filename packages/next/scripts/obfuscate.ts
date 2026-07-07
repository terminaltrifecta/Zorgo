/*
/scripts/obfuscate.ts

obfuscates the dist files to make
reverse engineering stores as difficult as reasonably possible
*/
import { execFileSync } from "child_process";
import { existsSync, unlinkSync } from "fs";
import { join } from "path";

const DIST = join(__dirname, "..", "dist");
const TARGETS = ["index.js", "index.mjs", "cli.js", "cli.mjs"];

for (const file of TARGETS) {
	const path = join(DIST, file);
	execFileSync(
		"npx",
		[
			"javascript-obfuscator",
			path,
			"--output", path,
			"--compact", "true",
			"--control-flow-flattening", "true",
			"--control-flow-flattening-threshold", "0.5",
			"--dead-code-injection", "true",
			"--dead-code-injection-threshold", "0.2",
			"--string-array", "true",
			"--string-array-encoding", "base64",
			"--string-array-threshold", "0.75",
			"--identifier-names-generator", "mangled",
			"--target", "node",
			"--source-map", "false",
		],
		{ stdio: "inherit" },
	);

	const map = `${path}.map`;
	if (existsSync(map)) unlinkSync(map);
}
