import "dotenv/config";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { z, ZodError } from "zod";
import { PriceError } from "@zorgo/universal";
import { startBoss } from "@zorgo/backend/messaging";
import { createIntegrationQueues } from "@zorgo/backend/integrations/outbound";
import { createBackendLog, api } from "@zorgo/backend/log";
import { log } from "../lib/logger";
import { createAuthMiddleware, type AppEnv } from "./middleware/auth";
import { devMiddleware } from "./middleware/dev";
import { healthApp } from "./health";
import { ensureFileGlobal } from "./polyfillFile";

ensureFileGlobal();

// Pattern 1: env validation at boot — crash immediately with a clear error if missing
const env = z.object({
	PORT: z.coerce.number().default(3000),
	GATEWAY_SECRET: z.string().min(1),
	WEBHOOK_SECRET: z.string().min(1),
	STRIPE_SECRET_KEY: z.string().min(1),
	SUPABASE_URL: z.string().url(),
	SUPABASE_SECRET_KEY: z.string().min(1),
	RESEND_API_KEY: z.string().optional(),
	NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
}).parse(process.env);

// Pattern 2: pino logger — re-exported here for use in route files
export { log };

// Named `event` (not `log`) because `log` is taken by the pino instance above.
// All structured event-catalog logging goes through this.
export const event = createBackendLog("main_service", log);

// Awaited before serve() below, not fire-and-forget: pg-boss's send() has no started-guard
// — it calls straight into the manager, whose connection pool is opened by start() — so a
// request landing in the boot window loses its AGENT_EVENTS job to the catch in emit().
const booted = startBoss().then(() => createIntegrationQueues());

// Import route handlers after env validation
import connectionTokenRoute from "./routes/connection-token";
import createOrderRoute from "./routes/create-order";
import createPaymentIntentRoute from "./routes/create-payment-intent";
import cashChargeRoute from "./routes/cash-charge";
import printReceiptRoute from "./routes/print-receipt";
import testServiceRoute from "./routes/test-service";
import webhookRoute from "./routes/webhook";
import { integrations, integrationsPublic } from "./integrations/routes";
import metricsRoute from "./routes/metrics";
import stripeConfigRoute from "./routes/stripe-config";
import resolveSlugRoute from "./routes/resolve-slug";
import twilioOptOutRoute from "./routes/twilio-opt-out";
import marketingRoute from "./routes/marketing";
import testRunRoute from "./routes/test-message-run";
import sendTestSmsRoute from "./routes/send-test-sms";
import accessCheckRoute from "./routes/access-check";
import refundRoute from "./routes/refund";
import recommendationsRoute from "./routes/recommendations";
import componentRecommendationsRoute from "./routes/component_rec";
import simultaneousRecommendationsRoute from "./routes/simultaneous-recommendations";
import contactRoute from "./routes/contact";
import inventoryRoute from "./routes/inventory";
import itemImageRoute from "./routes/item-image";
import { deviceRoutes, managementRoutes } from "./routes/device-auth";
import eventsRoute from "./routes/events";
import devicesRoute from "./routes/devices";
import deviceHealthRoute from "./routes/device-health";
import ordersRoute from "./routes/orders";
import locationsRoute from "./routes/locations";
import posPaymentFailuresRoute from "./routes/pos-payment-failures";
import customersRoute from "./routes/customers";
import distanceMatrixRoute from "./routes/distance-matrix";
import placesRoute from "./routes/places";
import getMonthlyReportRoute from "./routes/getMonthlyReport";
import cateringRoute from "./routes/catering";
import franchiseInfoRoute from "./routes/franchise-info";
import salesRoute from "./routes/sales";
import invitesRoute from "./routes/invites";

const app = new Hono<AppEnv>();

app.use(event.middleware());
app.use(cors());
app.use(logger());

// Public routes — registered before auth middleware
app.route("/", healthApp);
app.route("/webhook", webhookRoute);
app.route("/stripe-config", stripeConfigRoute);
app.route("/s", resolveSlugRoute);
app.route("/catering", cateringRoute);
app.route("/contact", contactRoute);
app.route("/test-service", testServiceRoute);
app.route("/twilio/opt-out", twilioOptOutRoute);
app.route("/device-auth", deviceRoutes);
app.route("/integrations", integrationsPublic);

// Auth middleware — all routes below require valid gateway auth context
app.use(createAuthMiddleware(env.GATEWAY_SECRET));

// Protected routes
app.route("/metrics", metricsRoute);
app.route("/events", eventsRoute);
app.route("/devices", devicesRoute);
app.route("/device-health", deviceHealthRoute);
app.route("/device-auth", managementRoutes);
app.route("/connection-token", connectionTokenRoute);
app.route("/create-order", createOrderRoute);
app.route("/create-payment-intent", createPaymentIntentRoute);
app.route("/cash-charge", cashChargeRoute);
app.route("/print-receipt", printReceiptRoute);
app.route("/marketing", marketingRoute);
app.route("/refund", refundRoute);
app.route("/inventory", inventoryRoute);
app.route("/orders", ordersRoute);
app.route("/locations", locationsRoute);
app.route("/recommendations", recommendationsRoute);
app.route("/component-recommendations", componentRecommendationsRoute);
app.route("/simultaneous-suggestions-and-component-edits", simultaneousRecommendationsRoute);
app.route("/item-image", itemImageRoute);
app.route("/pos-payment-failures", posPaymentFailuresRoute);
app.route("/customers", customersRoute);
app.route("/distance-matrix", distanceMatrixRoute);
app.route("/places", placesRoute);
app.route("/get-monthly-report", getMonthlyReportRoute);
app.route("/franchise-info", franchiseInfoRoute);
app.route("/sales", salesRoute);
app.route("/invites", invitesRoute);
app.route("/integrations", integrations);

// Dev-only routes
app.use("/dev/*", devMiddleware);
app.route("/dev/test-message-run", testRunRoute);
app.route("/dev/send-test-sms", sendTestSmsRoute);
app.route("/dev/access", accessCheckRoute);

// Global error handler
app.onError((err, c) => {
	if (err instanceof ZodError) {
		return c.json({ error: err.flatten() }, 400);
	}
	// An order the menu can't price is a bad payload, same as a schema failure.
	if (err instanceof PriceError) {
		return c.json({ error: err.message }, 400);
	}
	// ponytail: heuristic detection of supabase/postgrest errors via shape. swap to a wrapper if false positives appear.
	const pg = err as unknown as { code?: string; table?: string; details?: string };
	if (pg.code && pg.table) {
		event.error(
			api.supabase_failed,
			{ table: pg.table, op: "unknown", code: pg.code ?? null, message: err.message },
			err,
		);
	} else {
		event.error(
			api.unhandled,
			{ message: err.message, where: c.req.path },
			err,
		);
	}
	return c.json(
		{ error: env.NODE_ENV === "development" ? err.message : "Internal server error" },
		500,
	);
});

// A failed boss still serves — health checks and every non-emitting route stay useful, and
// the failure is loud in the log rather than silent per-request.
booted
	.catch((err) => log.error(err, "[BOOT] Failed to start pg-boss"))
	.then(() =>
		serve({ fetch: app.fetch, port: env.PORT, hostname: "::" }, () => {
			log.info(`main-service running on port ${env.PORT}`);
		}),
	);
