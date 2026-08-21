import { describe, it, expect } from "vitest";
import { spawn, execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const REPO = path.resolve(__dirname, "..");
// Stand-in for each service, unique enough that pgrep only ever matches this run's children.
const MARKER = "9997";

function strays(): number[] {
	try {
		return execFileSync("pgrep", ["-f", `sleep ${MARKER}`], { encoding: "utf8" })
			.trim()
			.split("\n")
			.filter(Boolean)
			.map(Number);
	} catch {
		return [];
	}
}

async function until(cond: () => boolean, ms: number): Promise<boolean> {
	const deadline = Date.now() + ms;
	while (Date.now() < deadline) {
		if (cond()) return true;
		await new Promise((r) => setTimeout(r, 100));
	}
	return cond();
}

// Stands in for a service that does not go down on SIGTERM — agent_service and
// background_workers both wait on server.close(), which never fires while a keep-alive
// socket is open, so they outlive a plain kill and hold their port into the next run.
function fakePnpmOnPath(): string {
	const bin = mkdtempSync(path.join(tmpdir(), "dev-backend-"));
	const pnpm = path.join(bin, "pnpm");
	writeFileSync(pnpm, `#!/bin/sh\ntrap '' TERM\nwhile :; do sleep ${MARKER}; done\n`);
	chmodSync(pnpm, 0o755);
	return bin;
}

describe("dev-backend.sh", () => {
	it("escalates to SIGKILL so a service that ignores SIGTERM cannot survive", async () => {
		const child = spawn("bash", ["scripts/dev-backend.sh"], {
			cwd: REPO,
			// Own process group, so the script is the only thing that receives the signal —
			// the services must die from the trap, not from the signal reaching them directly.
			detached: true,
			stdio: "ignore",
			env: { ...process.env, PATH: `${fakePnpmOnPath()}:${process.env.PATH}` },
		});

		try {
			expect(await until(() => strays().length >= 4, 15_000)).toBe(true);

			process.kill(child.pid!, "SIGINT");

			expect(await until(() => strays().length === 0, 20_000)).toBe(true);
		} finally {
			for (const pid of strays()) {
				try {
					process.kill(pid, "SIGKILL");
				} catch {
					/* already gone */
				}
			}
			try {
				process.kill(-child.pid!, "SIGKILL");
			} catch {
				/* already gone */
			}
		}
	}, 45_000);
});
