/**
 * Quick smoke test for the agent_service dist bundle.
 *
 * Usage:
 *   pnpm agent:build && node apps/zorgo_backend/api/agent_service/scripts/smoke-dist.mjs
 *
 * Checks:
 *   1. dist/server.js and dist/workers/runAgentWorkers.js exist.
 *   2. (If RUN_AGENT_SMOKE=1 and DATABASE_URL is set) Spawns the worker process
 *      with a short timeout and asserts skill registration appears in stdout.
 */

import { existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(__dirname, "..", "dist");

const requiredFiles = [
	"server.js",
	"workers/runAgentWorkers.js",
];

let failed = false;

for (const file of requiredFiles) {
	const full = resolve(distDir, file);
	if (!existsSync(full)) {
		console.error(`FAIL: missing ${full}`);
		failed = true;
	} else {
		console.log(`OK:   ${file}`);
	}
}

if (failed) {
	process.exit(1);
}

// Optional live spawn test (needs DATABASE_URL + Supabase env)
if (process.env.RUN_AGENT_SMOKE !== "1") {
	console.log("\nSkipping live spawn (set RUN_AGENT_SMOKE=1 to enable).");
	process.exit(0);
}

console.log("\nSpawning worker process (8s timeout)...");

const child = spawn("node", [resolve(distDir, "workers/runAgentWorkers.js")], {
	env: { ...process.env },
	stdio: ["ignore", "pipe", "pipe"],
});

let stdout = "";
let stderr = "";
child.stdout.on("data", (d) => { stdout += d.toString(); });
child.stderr.on("data", (d) => { stderr += d.toString(); });

const timeout = setTimeout(() => {
	child.kill("SIGTERM");
}, 8000);

child.on("close", (code) => {
	clearTimeout(timeout);

	const combined = stdout + stderr;
	if (combined.includes("skill(s) registered")) {
		console.log("OK:   Worker started and skills registered.");
	} else {
		console.error("FAIL: Did not see skill registration output.");
		console.error("--- stdout ---");
		console.error(stdout);
		console.error("--- stderr ---");
		console.error(stderr);
		process.exit(1);
	}
});
