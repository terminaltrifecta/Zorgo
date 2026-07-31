import { Hono } from "hono";
import Stripe from "stripe";
import { getStripeAccountIdForLocation } from "../../lib/utils";
import { authorizeLocation } from "../../lib/locations";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device") return c.json({ error: "Device authentication required" }, 403);

	const { locationId } = await c.req.json();
	if (!locationId) return c.json({ error: "Missing locationId in request body" }, 400);

	// Being a device is not being *this* device: the token names its own scope and
	// the body names a location, so without this a franchise A terminal mints a
	// Stripe Terminal token against any location's connected account.
	if (!(await authorizeLocation(auth, parseInt(locationId))))
		return c.json({ error: "Forbidden" }, 403);

	const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
	if (!stripeSecretKey) return c.json({ error: "Stripe secret key is not configured" }, 500);

	const stripe = new Stripe(stripeSecretKey);
	const stripeAccountId = await getStripeAccountIdForLocation(parseInt(locationId));
	log.info({ locationId, stripeAccountId }, "Creating connection token");

	const connectionToken = await stripe.terminal.connectionTokens.create(
		{},
		{ stripeAccount: stripeAccountId },
	);

	return c.json({
		secret: connectionToken.secret,
		...(process.env.NODE_ENV === "development" && {
			debug: { locationId, tokenPreview: connectionToken.secret.substring(0, 20) + "..." },
		}),
	});
});

export default app;
