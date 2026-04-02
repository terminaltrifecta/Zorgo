import dotenv from "dotenv";

// Load env vars for worker process
dotenv.config();

import { startBoss, stopBoss } from "../messaging/queue/boss";
import {
	registerFanOutWorker,
	registerSmsExecutorWorker,
	registerPersonalMarketerScheduler,
} from "../messaging/workers";
import { registerImageProcessingWorker } from "./imageProcessingWorker";

async function main() {
	console.log("[MESSAGING] Starting messaging workers...");
	const dryRun = (process.env.MESSAGING_DRY_RUN ?? "true") === "true";
	console.log(`[MESSAGING] Dry-run mode: ${dryRun ? "ON (no SMS will be sent)" : "OFF (live sends enabled)"}`);

	await startBoss();
	await registerFanOutWorker();
	await registerSmsExecutorWorker();
	await registerPersonalMarketerScheduler();
	await registerImageProcessingWorker();

	console.log("[MESSAGING] Workers registered and running.");
}

function shutdown(signal: string) {
	console.log(`[MESSAGING] Received ${signal}. Shutting down...`);
	stopBoss()
		.then(() => process.exit(0))
		.catch((err) => {
			console.error("[MESSAGING] Error during shutdown:", err);
			process.exit(1);
		});
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

main().catch((err) => {
	console.error("[MESSAGING] Fatal worker startup error:", err);
	process.exit(1);
});
