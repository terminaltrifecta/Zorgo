"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { RecommendationStore, MenuStore, useModalStore } from "@zorgo/universal/store";
import type {
	RecommendationRequest,
	RecommendationResult,
	RecommendationStrategy,
} from "@zorgo/universal/interfaces";

export function useRecommendations() {
	const router = useRouter();
	const recommendations = RecommendationStore((s) => s.recommendations);
	const isLoading = RecommendationStore((s) => s.isLoading);
	const error = RecommendationStore((s) => s.error);
	const strategy = RecommendationStore((s) => s.strategy);
	const lastFetchedAt = RecommendationStore((s) => s.lastFetchedAt);

	return {
		recommendations,
		isLoading,
		error,
		strategy,
		lastFetchedAt,
		refresh: (request: RecommendationRequest) =>
			RecommendationStore.getState().fetchRecommendations(request),
		setStrategy: (s: RecommendationStrategy) =>
			RecommendationStore.getState().setStrategy(s),
		clear: () => RecommendationStore.getState().clear()
	};
}
