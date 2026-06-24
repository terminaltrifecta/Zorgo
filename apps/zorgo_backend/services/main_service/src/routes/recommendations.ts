import { Hono } from "hono";
import { z } from "zod";
import type { RecommendationRequest } from "@zorgo/universal/interfaces";
import { supabase } from "../../lib/clients";
import {
	getRecommendations,
	processRecommendations,
	resolveRecommendationIdentity,
} from "@zorgo/backend";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const recommendationRequestSchema = z.object({
	userKey: z.string().trim().min(1, "userKey is required"),
	locationId: z.coerce.number().int().positive(),
	topK: z.coerce.number().int().min(1).max(25).optional(),
	strategy: z.literal("top_items").optional(),
});

app.post("/", async (c) => {
	const parsedRequest = recommendationRequestSchema.safeParse(await c.req.json());

	if (!parsedRequest.success) {
		return c.json({
			error: "Invalid recommendation request",
			details: parsedRequest.error.flatten(),
		}, 400);
	}

	const request: RecommendationRequest = { ...parsedRequest.data };
	const { locationId } = request;
	const auth = c.get("auth");

	if (!auth) return c.json({ error: "Authentication context missing" }, 401);

	const hasDirectLocationAccess = auth.locationIds?.includes(locationId) ?? false;
	let hasFranchiseAccess = false;

	if (!hasDirectLocationAccess && auth.franchiseIds?.length) {
		const { data: locationRow, error: locationError } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", locationId)
			.maybeSingle();

		if (locationError) throw new Error(`Failed to resolve franchise access: ${locationError.message}`);

		hasFranchiseAccess =
			typeof locationRow?.franchise_id === "number" &&
			auth.franchiseIds.includes(locationRow.franchise_id);
	}

	if (!hasDirectLocationAccess && !hasFranchiseAccess) {
		return c.json({ error: "Requested location is not accessible for this credential" }, 403);
	}

	const resolvedIdentity = await resolveRecommendationIdentity(supabase, {
		userKey: request.userKey,
		locationId,
	});
	const mlResult = await getRecommendations({
		...request,
		userKey: resolvedIdentity.effectiveUserKey,
	});
	const recommendations = await processRecommendations(mlResult.recommendations, supabase);

	return c.json({
		...mlResult,
		recommendations,
		metadata: {
			...(mlResult.metadata ?? {}),
			requestedUserKey: resolvedIdentity.requestedUserKey,
			effectiveUserKey: resolvedIdentity.effectiveUserKey,
			resolvedUserKey: resolvedIdentity.resolvedUserKey ?? null,
			resolutionSource: resolvedIdentity.resolutionSource,
		},
	});
});

export default app;
