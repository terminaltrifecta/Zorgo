import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.get("/", (c) => {
	const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
	if (!stripePublishableKey) {
		return c.json({ error: "Stripe publishable key is not configured on the server" }, 500);
	}
	return c.json({ publishableKey: stripePublishableKey });
});

export default app;
