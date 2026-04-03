import dotenv from "dotenv";

dotenv.config();

import { startBoss, stopBoss } from "@zorgo/backend";
import { registerFanOutWorker } from "./fan-out/fanOutWorker";
import { registerSmsExecutorWorker } from "./sms-executor/smsExecutorWorker";
import { registerImageProcessingWorker } from "./image-processing/imageProcessingWorker";

async function main() {
	console.log("[BACKGROUND_WORKERS] Starting pg-boss consumers...");
	const dryRun = (process.env.MESSAGING_DRY_RUN ?? "true") === "true";
	console.log(
		`[BACKGROUND_WORKERS] MESSAGING_DRY_RUN: ${dryRun ? "ON (no SMS sends)" : "OFF (live SMS)"}`,
	);

	await startBoss();
	await registerFanOutWorker();
	await registerSmsExecutorWorker();
	await registerImageProcessingWorker();

	console.log("[BACKGROUND_WORKERS] All workers registered.");
}

function shutdown(signal: string) {
	console.log(`[BACKGROUND_WORKERS] Received ${signal}. Shutting down...`);
	stopBoss()
		.then(() => process.exit(0))
		.catch((err) => {
			console.error("[BACKGROUND_WORKERS] Error during shutdown:", err);
			process.exit(1);
		});
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

main().catch((err) => {
	console.error("[BACKGROUND_WORKERS] Fatal startup error:", err);
	process.exit(1);
});
