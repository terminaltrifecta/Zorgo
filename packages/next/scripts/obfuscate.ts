/*
/scripts/obfuscate.ts

obfuscates the dist files to make
reverse engineering stores as difficult as reasonably possible
*/
import { execFileSync } from "child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import { join } from "path";

const DIST = join(__dirname, "..", "dist");
// components.* is intentionally absent: it must stay un-obfuscated so the
// consumer's Tailwind can scan its class names (see tsup.config.ts).
// slugs.* is intentionally absent too: it's two pure one-line re-exports with
// no sensitive logic, so obfuscating it would only add noise and bundle size.
const TARGETS = ["index.js", "index.mjs", "cli.js", "cli.mjs"];

// index is the browser-facing client SDK (stores use createContext); it must be a
// client module. The per-file "use client" directives in source are stripped when
// tsup bundles @zorgo into one file, and a tsup banner would get array-ified by the
// obfuscator's --string-array. So stamp the directive on the final output here,
// after obfuscation, where nothing can touch it. cli is Node-only — leave it alone.
const CLIENT_TARGETS = new Set(["index.js", "index.mjs"]);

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

	if (CLIENT_TARGETS.has(file)) {
		writeFileSync(path, `"use client";\n${readFileSync(path, "utf8")}`);
	}

	const map = `${path}.map`;
	if (existsSync(map)) unlinkSync(map);
}
