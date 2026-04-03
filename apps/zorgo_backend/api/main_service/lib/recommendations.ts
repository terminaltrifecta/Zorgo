import type {
	RecommendationRequest,
	RecommendationResponse,
	RecommendationResult,
	RecommendationStrategy,
} from "@zorgo/universal/interfaces";

function normalizePath(path: string) {
	return path.startsWith("/") ? path : `/${path}`;
}

function resolveRecommendationServiceUrl(pathOverride?: string) {
	const baseUrl =
		process.env.PYTHON_ML_API_URL ||
		process.env.RECOMMENDATION_SERVICE_URL ||
		"http://localhost:8000";
	const path =
		pathOverride ||
		process.env.PYTHON_ML_RECOMMENDATIONS_PATH ||
		"/recommendations";

	return `${baseUrl.replace(/\/+$/, "")}${normalizePath(path)}`;
}

function normalizeRecommendations(payload: unknown): RecommendationResult[] {
	if (Array.isArray(payload)) {
		return payload as RecommendationResult[];
	}

	if (
		payload &&
		typeof payload === "object" &&
		Array.isArray((payload as { recommendations?: unknown[] }).recommendations)
	) {
		return (payload as { recommendations: RecommendationResult[] }).recommendations;
	}

	return [];
}

function normalizeStrategy(
	strategy: RecommendationRequest["strategy"],
): RecommendationStrategy {
	return strategy === "discover" ? "discover" : "top_items";
}

export async function getRecommendations(
	request: RecommendationRequest,
): Promise<RecommendationResponse> {
	const strategy = normalizeStrategy(request.strategy);
	const topK = Math.max(1, Math.trunc(request.topK ?? 5));
	const sampleSize =
		strategy === "discover"
			? Math.max(1, Math.trunc(request.sampleSize ?? topK))
			: undefined;

	const response = await fetch(resolveRecommendationServiceUrl(), {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			user_key: request.userKey,
			restaurant_id: request.restaurantId,
			top_k: topK,
			strategy,
			...(sampleSize ? { sample_size: sampleSize } : {}),
			...(typeof request.seed === "number" ? { seed: request.seed } : {}),
		}),
	});

	const rawPayload = await response.json().catch(() => null);

	if (!response.ok) {
		const message =
			rawPayload &&
			typeof rawPayload === "object" &&
			"error" in rawPayload &&
			typeof (rawPayload as { error?: unknown }).error === "string"
				? (rawPayload as { error: string }).error
				: `Recommendation service returned ${response.status}`;

		throw new Error(message);
	}

	const activePersonality =
		rawPayload &&
		typeof rawPayload === "object" &&
		"active_personality" in rawPayload
			? ((rawPayload as { active_personality?: RecommendationResponse["activePersonality"] })
					.active_personality ?? null)
			: null;

	return {
		...(rawPayload && typeof rawPayload === "object" ? rawPayload : {}),
		ok: true,
		restaurantId: request.restaurantId,
		strategy,
		recommendations: normalizeRecommendations(rawPayload),
		activePersonality,
	};
}
