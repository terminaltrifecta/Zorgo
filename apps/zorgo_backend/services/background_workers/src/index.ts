import "dotenv/config";

import type { Server } from "node:http";
import express from "express";
import cors from "cors";
import { startBoss, stopBoss } from "@zorgo/backend/messaging";
import { registerFanOutWorker } from "./workers/fanOutWorker";
import { registerSmsExecutorWorker } from "./workers/smsExecutorWorker";
import { registerImageProcessingWorker } from "./workers/imageProcessingWorker";
import { registerVectorEmbeddingWorker } from "./workers/vectorEmbeddingWorker";
import { registerOrderTransitionWorker } from "./workers/orderTransitionWorker";
import { registerEventDrainWorker } from "./workers/eventDrainWorker";
import { registerDeviceLivenessWorker } from "./workers/deviceLivenessWorker";
import { registerSalesResearchWorker } from "./workers/salesResearchWorker";
import { registerIntegrationWorkers } from "@zorgo/backend/integrations/outbound";
import { healthRouter } from "./health";

const app = express();

app.use(cors());
app.use(express.json());

app.use(healthRouter);

app.get("/", (_req, res) => {
	res.json({
		message: "Zorgo Backend — Background Workers",
		service: "background-workers",
		endpoints: ["/health"],
	});
});

app.use((_req, res) => {
	res.status(404).json({
		error: "Route not found",
		service: "background-workers",
	});
});

app.use(
	(
		error: unknown,
		_req: express.Request,
		res: express.Response,
		_next: express.NextFunction,
	) => {
		console.error("[BACKGROUND_WORKERS] Server error:", error);
		const message =
			error instanceof Error ? error.message : "Something went wrong";
		res.status(500).json({
			error: "Internal server error",
			message:
				process.env.NODE_ENV === "development" ? message : "Something went wrong",
		});
	},
);

let httpServer: Server | undefined;
let eventDrainWorker: ReturnType<typeof registerEventDrainWorker> | undefined;
let deviceLivenessWorker: ReturnType<typeof registerDeviceLivenessWorker> | undefined;

function listenPort(): number {
	return parseInt(process.env.PORT || "3001", 10);
}

function startHttpServer() {
	const port = listenPort();
	httpServer = app.listen(port, "0.0.0.0", () => {
		console.log(
			`[BACKGROUND_WORKERS] HTTP server (health) on port ${port}`,
		);
	});
}

async function main() {
	console.log("[BACKGROUND_WORKERS] Starting pg-boss consumers...");
	const dryRun = (process.env.MESSAGING_DRY_RUN ?? "true") === "true";
	console.log(
		`[BACKGROUND_WORKERS] MESSAGING_DRY_RUN: ${dryRun ? "ON (no SMS sends)" : "OFF (live SMS)"}`,
	);

	await startBoss();
	await registerIntegrationWorkers();
	await registerFanOutWorker();
	await registerSmsExecutorWorker();
	await registerImageProcessingWorker();
	await registerVectorEmbeddingWorker();
	await registerOrderTransitionWorker();
	await registerSalesResearchWorker();
	eventDrainWorker = registerEventDrainWorker();
	deviceLivenessWorker = registerDeviceLivenessWorker();
	startHttpServer();

	console.log("[BACKGROUND_WORKERS] All workers registered.");
}

function shutdown(signal: string) {
	console.log(`[BACKGROUND_WORKERS] Received ${signal}. Shutting down...`);
	const finish = () => {
		const closeWorkers = Promise.all([
			eventDrainWorker?.close(),
			deviceLivenessWorker?.close(),
		]);
		closeWorkers
			.then(() => stopBoss())
			.then(() => process.exit(0))
			.catch((err) => {
				console.error("[BACKGROUND_WORKERS] Error during shutdown:", err);
				process.exit(1);
			});
	};

	if (httpServer) {
		httpServer.close(() => finish());
	} else {
		finish();
	}
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("uncaughtException", (err) => {
	console.error("[BACKGROUND_WORKERS] Uncaught exception:", err);
});
process.on("unhandledRejection", (reason) => {
	console.error("[BACKGROUND_WORKERS] Unhandled rejection:", reason);
});

main().catch((err) => {
	console.error("[BACKGROUND_WORKERS] Fatal startup error:", err);
	process.exit(1);
});
