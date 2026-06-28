import dotenv from "dotenv";

dotenv.config();

import { startBoss, stopBoss } from "@zorgo/backend/messaging";
import {
	registerServingSizeInitWorker,
	registerUsageVectorWorker,
	registerNudgingWorker,
	registerExpirePendingOrdersWorker,
} from "../inventory/workers";

async function main() {
	console.log("[INVENTORY] Starting inventory workers...");

	await startBoss();
	await registerServingSizeInitWorker();
	await registerUsageVectorWorker();
	await registerNudgingWorker();
	await registerExpirePendingOrdersWorker();

	console.log("[INVENTORY] Workers registered and running.");
}

function shutdown(signal: string) {
	console.log(`[INVENTORY] Received ${signal}. Shutting down...`);
	stopBoss()
		.then(() => process.exit(0))
		.catch((err) => {
			console.error("[INVENTORY] Error during shutdown:", err);
			process.exit(1);
		});
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

main().catch((err) => {
	console.error("[INVENTORY] Fatal worker startup error:", err);
	process.exit(1);
});
