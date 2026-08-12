import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { AuthContext } from "@zorgo/universal";

export { log } from "./logger";
import { log, event } from "./logger";
import { api } from "@zorgo/backend/log";
import { auth } from "./middleware/auth";
import { rateLimit } from "./middleware/rateLimit";
import { forward } from "./middleware/forward";
import { authRoutes } from "./routes/auth";

type Variables = { auth: AuthContext | null };
const app = new Hono<{ Variables: Variables }>();

app.use(requestId());
app.use(event.middleware());
app.use(cors());
app.use(logger());

app.onError((err, c) => {
	event.error(
		api.unhandled,
		{ message: err.message, where: c.req.path },
		err,
	);
	return c.json({ error: "Internal server error" }, 500);
});

// Public routes — resolved before auth middleware fires
app.route("/auth", authRoutes);
app.all("/webhook/*", forward("main"));
app.all("/stripe-config", forward("main"));
app.all("/metrics", forward("main"));
app.all("/s/*", forward("main"));
app.all("/catering", forward("main"));
app.all("/catering/*", forward("main"));
app.all("/contact", forward("main"));
app.all("/contact/*", forward("main"));
app.all("/device-auth/activate/request", forward("main"));
app.all("/device-auth/activate/status/*", forward("main"));
app.all("/integrations/square/oauth/callback", forward("main"));
app.all("/integrations/square/webhook", forward("main"));
app.all("/test-service", forward("main"));
app.get("/health", (c) => c.json({ ok: true }));

// Auth + rate limit gate
app.use(auth);
app.use(rateLimit);

app.all("/agent/*", forward("agent"));
app.all("/*", forward("main"));

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port });
log.info({ port }, "[gateway] listening");
