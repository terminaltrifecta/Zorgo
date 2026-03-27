import dotenv from "dotenv";

dotenv.config();

import { startBoss, stopBoss } from "@zorgo/backend";
import { discoverAndRegisterSkills } from "../engine/registry";
import { registerSchedules } from "../engine/scheduler";
import { registerTriggerWorkers } from "../engine/triggerWorker";

async function main() {
	console.log("[AGENT] Starting agent workers...");

	await startBoss();
	await discoverAndRegisterSkills();
	await registerTriggerWorkers();
	await registerSchedules();

	console.log("[AGENT] Workers registered and running.");
}

function shutdown(signal: string) {
	console.log(`[AGENT] Received ${signal}. Shutting down...`);
	stopBoss()
		.then(() => process.exit(0))
		.catch((err) => {
			console.error("[AGENT] Error during shutdown:", err);
			process.exit(1);
		});
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

main().catch((err) => {
	console.error("[AGENT] Fatal worker startup error:", err);
	process.exit(1);
});
