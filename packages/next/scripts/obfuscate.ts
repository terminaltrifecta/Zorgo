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
// item-page.* is absent for the same Tailwind reason as components.*: it holds
// the /menu/[slug] markup, and the consumer scans it with @source.
// order-page.* is absent for the same reason: it holds the /order/[orderId] markup.
// legal.* is absent for the Tailwind reason as well — LegalPage ships its own
// class names and the consumer scans it with @source.
// server.* holds the site-token exchange and prebuild logic — sensitive, and
// server-only, so obfuscate it too (unlike components/slugs, it never needs to
// stay readable for Tailwind and isn't a trivial re-export).
const TARGETS = ["index.js", "index.mjs", "cli.js", "cli.mjs", "server.js", "server.mjs"];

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
			// 'hexadecimal' (unique long names), NOT 'mangled': mangled reuses short
			// names (a, b, c…) across scopes and can alias a `const` binding and a
			// separate reassigned variable to the same name, emitting invalid
			// "reassign to const" code that Next's SWC compiler rejects. The
			// collision is random, so a bad build ships only intermittently.
			"--identifier-names-generator", "hexadecimal",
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
