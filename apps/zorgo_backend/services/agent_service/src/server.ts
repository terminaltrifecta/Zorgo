import "dotenv/config";
import type { Server } from "http";
import express from "express";
import cors from "cors";
import { startBoss, stopBoss } from "@zorgo/backend/messaging";
import { registerSchedules } from "./engine/scheduler";
import { registerTriggerWorkers } from "./engine/triggerWorker";
import alertRoutes from "./routes/alerts";
import internalRoutes from "./routes/internal";
import invokeRoutes from "./routes/invoke";
import previewRoutes from "./routes/preview";
import { healthRouter } from "./health";
import { startRequestWorker } from "./workers/requestWorker";

if (!process.env.PORTAL_URL) throw new Error("[AGENT] PORTAL_URL is required but not set");

const app = express();
const PORT = parseInt(process.env.PORT || "3001", 10);

app.use(cors());
app.use(express.json());

app.use(healthRouter);

app.get("/", (_req, res) => {
	res.json({
		message: "Zorgo Backend API - Agent Service",
		version: "1.0.0",
		endpoints: ["/health", "/alerts", "/alerts/:id/respond", "/preview"],
	});
});

app.use("/alerts", alertRoutes);
app.use("/internal", internalRoutes);
app.use("/invoke", invokeRoutes);
app.use("/preview", previewRoutes);

app.use((_req, res) => {
	res.status(404).json({
		error: "Route not found",
		service: "agent-service",
	});
});

app.use(
	(
		error: any,
		_req: express.Request,
		res: express.Response,
		_next: express.NextFunction,
	) => {
		console.error("[AGENT] Server error:", error);
		res.status(500).json({
			error: "Internal server error",
			message:
				process.env.NODE_ENV === "development"
					? error.message
					: "Something went wrong",
		});
	},
);

function attachShutdown(server: Server) {
	let shuttingDown = false;

	function shutdown(signal: string) {
		if (shuttingDown) return;
		shuttingDown = true;
		console.log(`[AGENT] Received ${signal}. Shutting down...`);
		server.close(() => {
			stopBoss()
				.then(() => process.exit(0))
				.catch((err) => {
					console.error("[AGENT] Error during shutdown:", err);
					process.exit(1);
				});
		});
	}

	process.on("SIGTERM", () => shutdown("SIGTERM"));
	process.on("SIGINT", () => shutdown("SIGINT"));
}

async function boot() {
	await startBoss();
	await registerTriggerWorkers();
	await registerSchedules();
	startRequestWorker();
	console.log("[AGENT] Workers registered and running.");

	const server = app.listen(PORT, "::", () => {
		console.log(`[AGENT] Agent Service running on port ${PORT}`);
		console.log(`[AGENT] Health check: http://localhost:${PORT}/health`);
	});

	attachShutdown(server);
}

boot().catch((err) => {
	console.error("[AGENT] Failed to start agent service:", err);
	process.exit(1);
});
