import "dotenv/config";
import express from "express";
import cors from "cors";
import { startBoss } from "@zorgo/backend/messaging";

// Load environment variables FIRST
console.log(
	"[BOOT] Loaded env vars. WEBHOOK_SECRET prefix:",
	process.env.WEBHOOK_SECRET
		? process.env.WEBHOOK_SECRET.slice(0, 20) + "…"
		: "(missing)",
);

startBoss().catch((err) => {
	console.error("[BOOT] Failed to start pg-boss:", err);
});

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
import resolveSlugRoute from "./routes/resolve-slug";
import twilioOptOutRoute from "./routes/twilio-opt-out";
import marketingRoute from "./routes/marketing";
import testRunRoute from "./routes/test-message-run";
import sendTestSmsRoute from "./routes/send-test-sms";
import { authMiddleware } from "./middleware/auth";
import refundRoute from "./routes/refund";
import recommendationsRoute from "./routes/recommendations";
import componentRecommendationsRoute from "./routes/component_rec";
import simultaneousRecommendationsRoute from "./routes/simultaneous-recommendations";
import contactRoute from "./routes/contact";
import inventoryRoute from "./routes/inventory";
import itemImageRoute from "./routes/item-image";
import deviceAuthRoute from "./routes/device-auth";
import diagnosticsRoute from "./routes/diagnostics";
import ordersRoute from "./routes/orders";
import posPaymentFailuresRoute from "./routes/pos-payment-failures";
import { healthRouter } from "./health";
import { ZodError } from "zod";
import customersRoute from "./routes/customers";
import { devMiddleware } from "./middleware/dev";
import distanceMatrixRoute from "./routes/distance-matrix";
import getMonthlyReportRoute from "./routes/getMonthlyReport";
import cateringRoute from "./routes/catering";

const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);
app.use(cors());
app.use(authMiddleware);

app.use("/webhook", express.raw({ type: "application/json" }), webhookRoute);

// Parse JSON for all routes except webhook (which needs raw body)
app.use(express.json());
// Twilio posts urlencoded bodies; scope it to this route only
app.use(
	"/twilio/opt-out",
	express.urlencoded({ extended: false }),
	twilioOptOutRoute,
);

app.use(healthRouter);

// Root endpoint
app.get("/", (req, res) => {
	res.json({
		message: "Zorgo Backend API - Main Service",
		version: "1.0.0",
		endpoints: [
			"/health",
			"/agent/* (proxy → agent service)",
			"/connection-token",
			"/create-order",
			"/create-payment-intent",
			"/cash-charge",
			"/print-receipt",
			"/send-receipt",
			"/send-sms",
			"/test-service",
			"/stripe-config",
			"/webhook",
			"/metrics",
			"/marketing",
			"/twilio/opt-out",
			"/s/:slug",
			"/refund",
			"/orders/*",
			"/recommendations",
			"/component-recommendations",
			"/simultaneous-suggestions-and-component-edits",
			"/contact",
			"/item-image",
			"/device-auth/*",
			"/diagnostics/*",
			"/pos-payment-failures",
			"/get-monthly-report",
		],
	});
});

// Protected API Routes (require JWT or API key)
app.use("/connection-token", connectionTokenRoute);
app.use("/create-order", createOrderRoute);
app.use("/create-payment-intent", createPaymentIntentRoute);
app.use("/cash-charge", cashChargeRoute);
app.use("/print-receipt", printReceiptRoute);
app.use("/send-receipt", sendReceiptRoute);
app.use("/marketing", marketingRoute);
app.use("/refund", refundRoute);
app.use("/inventory", inventoryRoute);
app.use("/orders", ordersRoute);
app.use("/recommendations", recommendationsRoute);
app.use("/component-recommendations", componentRecommendationsRoute);
app.use("/simultaneous-suggestions-and-component-edits", simultaneousRecommendationsRoute);
app.use("/item-image", itemImageRoute);
app.use("/pos-payment-failures", posPaymentFailuresRoute);
app.use("/customers", customersRoute);
app.use("/diagnostics", diagnosticsRoute);
app.use("/distance-matrix", distanceMatrixRoute);
app.use("/get-monthly-report", getMonthlyReportRoute);
// dev only routes
app.use("/dev/test-message-run", devMiddleware, testRunRoute);
app.use("/dev/send-test-sms", devMiddleware, sendTestSmsRoute);

// Public API Routes
app.use("/catering", cateringRoute);
app.use("/stripe-config", stripeConfigRoute);
app.use("/metrics", metricsRoute);
app.use("/s", resolveSlugRoute);
app.use("/test-service", testServiceRoute);
app.use("/contact", contactRoute)
app.use("/device-auth", deviceAuthRoute);

// Handle 404 - use proper Express syntax without problematic wildcard
app.use((req, res) => {
	res.status(404).json({
		error: "Route not found",
		service: "main-api-service",
		path: req.path,
		method: req.method,
		availableEndpoints: [
			"/health",
			"/agent/* (proxy → agent service)",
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
			"/marketing",
			"/twilio/opt-out",
			"/s/:slug",
			"/orders/*",
			"/recommendations",
			"/component-recommendations",
			"/simultaneous-suggestions-and-component-edits",
			"/contact",
			"/inventory",
			"/item-image",
			"/device-auth/*",
			"/diagnostics/*",
			"/pos-payment-failures",
			"/distance-matrix",
			"/get-monthly-report",
		],
	});
});

// Error handling middleware
app.use(
	(
		error: any,
		req: express.Request,
		res: express.Response,
		next: express.NextFunction,
	) => {
		if (error instanceof ZodError) {
			res.status(400).json({ error: error.flatten() });
			return;
		}
		console.error("❌ Server error:", error);
		res.status(500).json({
			error:
				process.env.NODE_ENV === "development"
					? error?.message ?? "Internal server error"
					: "Internal server error",
		});
	},
);

// Start server
app.listen(PORT, "0.0.0.0", () => {
	console.log(`🚀 Main API Service running on port ${PORT}`);
	console.log(`📋 Health check: http://localhost:${PORT}/health`);
	console.log(`🌐 Environment: ${process.env.NODE_ENV || "development"}`);
});
