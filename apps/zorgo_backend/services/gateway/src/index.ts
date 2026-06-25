import "dotenv/config";
import pino from "pino";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { cors } from "hono/cors";
import type { AuthContext } from "@zorgo/universal";

export const log = pino({
	level: process.env.LOG_LEVEL ?? "info",
	...(process.env.NODE_ENV === "development" && { transport: { target: "pino-pretty" } }),
});
import { auth } from "./middleware/auth";
import { rateLimit } from "./middleware/rateLimit";
import { forward } from "./middleware/forward";
import { authRoutes } from "./routes/auth";

type Variables = { auth: AuthContext | null };
const app = new Hono<{ Variables: Variables }>();

app.use(requestId());
app.use(cors());

// Public routes — resolved before auth middleware fires
app.route("/auth", authRoutes);
app.all("/webhook/*", forward("main"));
app.all("/stripe-config", forward("main"));
app.all("/metrics", forward("main"));
app.all("/s/*", forward("main"));
app.all("/catering", forward("main"));
app.all("/contact", forward("main"));
app.all("/contact/*", forward("main"));
app.all("/device-auth/activate/request", forward("main"));
app.all("/device-auth/activate/status/*", forward("main"));
app.all("/test-service", forward("main"));
app.get("/health", (c) => c.json({ ok: true }));

// Auth + rate limit gate
app.use(auth);
app.use(rateLimit);

app.all("/agent/*", forward("agent"));
app.all("/*", forward("main"));

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) });
