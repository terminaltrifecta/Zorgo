import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { startBoss } from "@zorgo/backend";
import { discoverAndRegisterSkills } from "./engine/registry";
import alertRoutes from "./routes/alerts";
import internalRoutes from "./routes/internal";

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || "3001", 10);

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
	res.json({
		status: "healthy",
		service: "agent-service",
		timestamp: new Date().toISOString(),
		environment: process.env.NODE_ENV || "development",
	});
});

app.get("/", (_req, res) => {
	res.json({
		message: "Zorgo Backend API - Agent Service",
		version: "1.0.0",
		endpoints: ["/health", "/alerts", "/alerts/:id/respond"],
	});
});

app.use("/alerts", alertRoutes);
app.use("/internal", internalRoutes);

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

async function boot() {
	await startBoss();
	await discoverAndRegisterSkills();

	app.listen(PORT, "0.0.0.0", () => {
		console.log(`[AGENT] Agent Service running on port ${PORT}`);
		console.log(`[AGENT] Health check: http://localhost:${PORT}/health`);
	});
}

boot().catch((err) => {
	console.error("[AGENT] Failed to start agent service:", err);
	process.exit(1);
});
