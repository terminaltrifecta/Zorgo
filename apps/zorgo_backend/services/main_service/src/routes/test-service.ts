import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.get("/", (c) =>
	c.json({
		message: "Hello from GET Test Service!",
		timestamp: new Date().toISOString(),
		method: c.req.method,
	}),
);

app.post("/", async (c) =>
	c.json({
		message: "Hello from POST Test Service!",
		dataReceived: await c.req.json(),
		timestamp: new Date().toISOString(),
		method: c.req.method,
	}, 201),
);

export default app;
