import { Hono } from "hono";
import type { Location } from "@zorgo/universal";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { redis, supabase } from "../../lib/clients";
import { PUBLIC_LOCATION_COLUMNS, authorizeLocation } from "../../lib/locations";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

// Strict: a device token flips runtime switches only — never name/hours/stripe ids.
const PatchSchema = z
	.object({ force_close: z.boolean().optional(), delivery_paused: z.boolean().optional() })
	.strict();

app.patch("/:locationId", zValidator("json", PatchSchema), async (c) => {
	const locationId = Number(c.req.param("locationId"));
	if (!Number.isInteger(locationId) || locationId <= 0) {
		return c.json({ error: "Invalid location id" }, 400);
	}
	if (!(await authorizeLocation(c.get("auth"), locationId))) {
		return c.json({ error: "Not authorized for this location" }, 403);
	}

	const { data, error } = await supabase
		.from("locations")
		.update(c.req.valid("json"))
		.eq("location_id", locationId)
		.select(PUBLIC_LOCATION_COLUMNS)
		.single();
	if (error) {
		log.error({ err: error, locationId }, "location patch failed");
		return c.json({ error: "Failed to update location" }, 500);
	}
	const row = data as unknown as Location;

	// The public cache only feeds the next site build; runtime reads bypass it.
	// Redis being down must not fail the write.
	try {
		await redis.del(`franchise:locations:public:${row.franchise_id}`);
	} catch (err) {
		log.warn({ err, locationId }, "location cache invalidation failed");
	}

	return c.json({ data: row });
});

export default app;
