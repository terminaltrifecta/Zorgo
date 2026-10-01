import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { authorize, Platforms, type Access } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const ParamSchema = z.object({
	locationId: z.coerce.number().int().positive(),
});

const StatusSchema = z
	.object({
		force_close: z.boolean().optional(),
		delivery_paused: z.boolean().optional(),
	})
	.strict()
	.refine((patch) => Object.keys(patch).length > 0, {
		message: "Nothing to update",
	});

const route = new Hono<AppEnv>();

// Site tokens carry locationIds too, and so do kiosks — both sit in front of
// customers, so tenant access alone must not be enough to close a store.
function isStaff(auth: Access | undefined): boolean {
	if (auth?.type === "device") return auth.platform === Platforms.Pos;
	return auth?.type === "dashboard";
}

// The switches staff flip from the POS during service. Written with the service
// client: the locations UPDATE policy is open to any authenticated user, so
// access is decided here instead.
route.patch(
	"/:locationId/status",
	zValidator("param", ParamSchema),
	zValidator("json", StatusSchema),
	async (c) => {
		const { locationId } = c.req.valid("param");
		const patch = c.req.valid("json");
		const auth = c.get("auth");

		if (!isStaff(auth) || !authorize(auth, { locationId })) {
			return c.json({ error: "Not authorized for this location" }, 403);
		}

		const { data, error } = await supabase
			.from("locations")
			.update(patch)
			.eq("location_id", locationId)
			.select("*")
			.maybeSingle();
		if (error) throw error;
		if (!data) return c.json({ error: "Location not found" }, 404);

		log.info(
			{ locationId, patch, by: auth?.type === "device" ? `device:${auth.deviceId}` : auth?.userId },
			"Location status updated",
		);
		return c.json({ data });
	},
);

export default route;
