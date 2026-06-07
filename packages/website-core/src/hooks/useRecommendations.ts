"use client";

import { RecommendationStore } from "@zorgo/universal/store";
import type { RecommendationRequest } from "@zorgo/universal/interfaces";

export function useRecommendations() {
	const recommendations = RecommendationStore((s) => s.recommendations);
	const buckets = RecommendationStore((s) => s.buckets);
	const response = RecommendationStore((s) => s.response);
	const isLoading = RecommendationStore((s) => s.isLoading);
	const error = RecommendationStore((s) => s.error);
	const lastFetchedAt = RecommendationStore((s) => s.lastFetchedAt);

	return {
		recommendations,
		buckets,
		response,
		isLoading,
		error,
		lastFetchedAt,
		refresh: (request: RecommendationRequest) =>
			RecommendationStore.getState().fetchRecommendations(request),
		clear: () => RecommendationStore.getState().clear(),
	};
}
