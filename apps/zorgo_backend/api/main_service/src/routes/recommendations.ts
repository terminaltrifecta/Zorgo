import express from "express";
import { z } from "zod";
import type { RecommendationRequest } from "@zorgo/universal/interfaces";
import { supabase } from "../../lib/clients";
import {
	getRecommendations,
	processRecommendations,
	resolveRecommendationIdentity,
} from "@zorgo/backend";

const router = express.Router();

const recommendationRequestSchema = z.object({
	userKey: z.string().trim().min(1, "userKey is required"),
	locationId: z.coerce.number().int().positive(),
	topK: z.coerce.number().int().min(1).max(25).optional(),
	strategy: z.literal("top_items").optional(),
});

router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "recommendations",
		timestamp: new Date().toISOString(),
	});
});

router.post("/", async (req, res) => {
	try {
		const parsedRequest = recommendationRequestSchema.safeParse(req.body);

		if (!parsedRequest.success) {
			res.status(400).json({
				error: "Invalid recommendation request",
				details: parsedRequest.error.flatten(),
			});
			return;
		}

		const request: RecommendationRequest = {
			...parsedRequest.data,
		};
		const { locationId } = request;
		const auth = (req as any).auth as
			| { franchiseIds?: number[]; locationIds?: number[] }
			| undefined;

		if (!auth) {
			res.status(401).json({ error: "Authentication context missing" });
			return;
		}

		const hasDirectLocationAccess =
			auth.locationIds?.includes(locationId) ?? false;
		let hasFranchiseAccess = false;

		if (!hasDirectLocationAccess && auth.franchiseIds?.length) {
			const { data: locationRow, error: locationError } = await supabase
				.from("locations")
				.select("franchise_id")
				.eq("location_id", locationId)
				.maybeSingle();

			if (locationError) {
				throw new Error(
					`Failed to resolve franchise access for location ${locationId}: ${locationError.message}`,
				);
			}

			hasFranchiseAccess =
				typeof locationRow?.franchise_id === "number" &&
				auth.franchiseIds.includes(locationRow.franchise_id);
		}

		const allowedLocation = hasDirectLocationAccess || hasFranchiseAccess;

		if (!allowedLocation) {
			res.status(403).json({
				error: "Requested location is not accessible for this credential",
			});
			return;
		}

		const resolvedIdentity = await resolveRecommendationIdentity(supabase, {
			userKey: request.userKey,
			locationId,
		});
		const mlResult = await getRecommendations({
			...request,
			userKey: resolvedIdentity.effectiveUserKey,
		});
		const recommendations = await processRecommendations(
			mlResult.recommendations,
			supabase,
		);

		res.json({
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
	} catch (error: any) {
		console.error("[RECOMMENDATIONS] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch recommendations",
		});
	}
});

export default router;
