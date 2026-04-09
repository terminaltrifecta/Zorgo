import express from "express";
import { z } from "zod";
import type {
	RecommendationRequest,
	RecommendationResult,
	OrderComponent,
} from "@zorgo/universal/interfaces";
import { supabase } from "../../lib/clients";
import { getRecommendations, processRecommendations } from "@zorgo/backend";

const router = express.Router();

const recommendationRequestSchema = z.object({
	userKey: z.string().trim().min(1, "userKey is required"),
	restaurantId: z.coerce.number().int().positive(),
	topK: z.coerce.number().int().min(1).max(25).optional(),
	strategy: z.enum(["top_items", "discover"]).optional(),
	sampleSize: z.coerce.number().int().min(1).max(25).optional(),
	seed: z.coerce.number().int().optional(),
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

		const request = parsedRequest.data as RecommendationRequest;
		const auth = (req as any).auth as
			| { franchiseIds?: number[]; locationIds?: number[] }
			| undefined;

		if (!auth) {
			res.status(401).json({ error: "Authentication context missing" });
			return;
		}

		const allowedRestaurant =
			auth.franchiseIds?.includes(request.restaurantId) ||
			auth.locationIds?.includes(request.restaurantId);

		if (!allowedRestaurant) {
			res.status(403).json({
				error: "Requested restaurant is not accessible for this credential",
			});
			return;
		}

		const mlResult = await getRecommendations(request);

		const recommendations = await processRecommendations(mlResult.recommendations, supabase);

		res.json({ ...mlResult, recommendations });
	} catch (error: any) {
		console.error("[RECOMMENDATIONS] Error:", error);
		res.status(502).json({
			error: error?.message ?? "Failed to fetch recommendations",
		});
	}
});

export default router;
