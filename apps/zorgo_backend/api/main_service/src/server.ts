import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { startBoss } from "./messaging/queue/boss";

// Load environment variables FIRST
dotenv.config();
console.log(
	"[BOOT] Loaded env vars. WEBHOOK_SECRET prefix:",
	process.env.WEBHOOK_SECRET
		? process.env.WEBHOOK_SECRET.slice(0, 20) + "…"
		: "(missing)"
);

// The server instance should be aware of the boss instance locally.
startBoss();

// Import route handlers (after env vars are loaded)
import connectionTokenRoute from "./routes/connection-token";
import createOrderRoute from "./routes/create-order";
import createPaymentIntentRoute from "./routes/create-payment-intent";
import cashChargeRoute from "./routes/cash-charge";
import printReceiptRoute from "./routes/print-receipt";
import sendReceiptRoute from "./routes/send-receipt";
import testServiceRoute from "./routes/test-service";
import webhookRoute from "./routes/webhook";
import metricsRoute from "./routes/metrics";
import stripeConfigRoute from "./routes/stripe-config";
import messageBlastsRoute from "./routes/message-blasts";
import twilioOptOutRoute from "./routes/twilio-opt-out";
import { authMiddleware } from "./middleware/auth";

const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);
// Middleware
app.use(cors());
app.use("/webhook", express.raw({ type: "application/json" }), webhookRoute);

// Parse JSON for all routes except webhook (which needs raw body)
app.use(express.json());
// Twilio posts urlencoded bodies; scope it to this route only
app.use(
	"/twilio/opt-out",
	express.urlencoded({ extended: false }),
	twilioOptOutRoute
);

// Health check endpoint
app.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "main-api-service",
		timestamp: new Date().toISOString(),
		environment: process.env.NODE_ENV || "development",
	});
});

// Root endpoint
app.get("/", (req, res) => {
	res.json({
		message: "Zorgo Backend API - Main Service",
		version: "1.0.0",
		endpoints: [
			"/health",
			"/connection-token",
			"/create-order",
			"/create-payment-intent",
			"/cash-charge",
			"/print-receipt",
			"/send-receipt",
			"/test-service",
			"/stripe-config",
			"/webhook",
			"/metrics",
			"/message-blasts",
			"/twilio/opt-out",
		],
	});
});

// Protected API Routes (require JWT or API key)
app.use("/connection-token", authMiddleware, connectionTokenRoute);
app.use("/create-order", authMiddleware, createOrderRoute);
app.use("/create-payment-intent", authMiddleware, createPaymentIntentRoute);
app.use("/cash-charge", authMiddleware, cashChargeRoute);
app.use("/print-receipt", authMiddleware, printReceiptRoute);
app.use("/send-receipt", authMiddleware, sendReceiptRoute);
app.use("/message-blasts", authMiddleware, messageBlastsRoute);

// Public API Routes
app.use("/test-service", testServiceRoute);
app.use("/stripe-config", stripeConfigRoute);
app.use("/metrics", metricsRoute);

// ----------------------------------------------------------------
// Development-only test route for messaging (no auth required)
// ----------------------------------------------------------------
if (process.env.NODE_ENV === "development") {
	app.post("/dev/test-blast", async (req, res) => {
		console.log("[DEV] Test blast endpoint hit");
		try {
			const { createMessageBlastJob } = await import("./messaging/producer");
			const { CreateBlastBodySchema } = await import("./messaging/types");

			// Get franchise ID from query param or default to 1
			const franchiseId = Number(req.query.franchiseId) || 1;

			const request = CreateBlastBodySchema.parse({
				...req.body,
				dryRun: req.body.dryRun ?? true, // Default to dry run for safety
			});

			console.log(`[DEV] Creating blast for franchise ${franchiseId}:`, request);

			const { blast, jobId } = await createMessageBlastJob(franchiseId, request);

			console.log(`[DEV] Blast created: ${blast.id}, Job: ${jobId}`);

			res.status(201).json({
				ok: true,
				message: "Blast created! Watch the worker terminal for processing logs.",
				blastId: blast.id,
				jobId,
				blast,
			});
		} catch (err: any) {
			console.error("[DEV] Test blast error:", err);
			res.status(400).json({
				ok: false,
				error: err?.message ?? String(err),
			});
		}
	});

	console.log("🧪 Dev test route enabled: POST /dev/test-blast");
}
// Handle 404 - use proper Express syntax without problematic wildcard
app.use((req, res) => {
	res.status(404).json({
		error: "Route not found",
		service: "main-api-service",
		path: req.path,
		method: req.method,
		availableEndpoints: [
			"/health",
			"/connection-token",
			"/create-order",
			"/create-payment-intent",
			"/cash-charge",
			"/print-receipt",
			"/send-receipt",
			"/test-service",
			"/stripe-config",
			"/webhook",
			"/metrics",
			"/message-blasts",
			"/twilio/opt-out",
		],
	});
});

// Error handling middleware
app.use(
	(
		error: any,
		req: express.Request,
		res: express.Response,
		next: express.NextFunction
	) => {
		console.error("❌ Server error:", error);
		res.status(500).json({
			error: "Internal server error",
			message:
				process.env.NODE_ENV === "development"
					? error.message
					: "Something went wrong",
		});
	}
);

// Start server
app.listen(PORT, "0.0.0.0", () => {
	console.log(`🚀 Main API Service running on port ${PORT}`);
	console.log(`📋 Health check: http://localhost:${PORT}/health`);
	console.log(`🌐 Environment: ${process.env.NODE_ENV || "development"}`);
});
