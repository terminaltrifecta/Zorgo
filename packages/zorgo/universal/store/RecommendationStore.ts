import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
	RecommendationRequest,
	RecommendationResponse,
	RecommendationResult,
	RecommendationStrategy,
} from "../interfaces";
import { API_BASE_URL } from "../constants";
import WebsiteCoreStore from "./WebsiteCoreStore";
import LogStore from "./LogStore";

export interface RecommendationState {
	recommendations: RecommendationResult[];
	isLoading: boolean;
	error: string | null;
	strategy: RecommendationStrategy;
	lastFetchedAt: Date | null;

	fetchRecommendations: (request: RecommendationRequest) => Promise<void>;
	setStrategy: (strategy: RecommendationStrategy) => void;
	clear: () => void;
}

const RecommendationStore = create<RecommendationState>()(
	devtools(
		immer((set) => ({
			recommendations: [],
			isLoading: false,
			error: null,
			strategy: "top_items",
			lastFetchedAt: null,

			fetchRecommendations: async (request: RecommendationRequest) => {
				set((state) => {
					state.isLoading = true;
					state.error = null;
				});

				try {
					const headers = WebsiteCoreStore.getState().getAuthHeaders();

					const response = await fetch(`${API_BASE_URL}/recommendations`, {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							...headers,
						},
						body: JSON.stringify(request),
					});

					if (!response.ok) {
						const body = await response.json().catch(() => null);
						throw new Error(body?.error ?? `Server error: ${response.status}`);
					}

					const payload: RecommendationResponse = await response.json();

					set((state) => {
						state.recommendations = payload.recommendations ?? [];
						state.strategy = request.strategy ?? "top_items";
						state.isLoading = false;
						state.lastFetchedAt = new Date();
					});
				} catch (err: any) {
					const errorMessage = err?.message ?? "Failed to fetch recommendations";
					LogStore.getState().error(`[RecommendationStore] fetchRecommendations failed: ${errorMessage}`);
					
					set((state) => {
						state.error = errorMessage;
						state.isLoading = false;
					});
				}
			},

			setStrategy: (strategy: RecommendationStrategy) => {
				set((state) => {
					state.strategy = strategy;
				});
			},

			clear: () => {
				set((state) => {
					state.recommendations = [];
					state.error = null;
					state.lastFetchedAt = null;
				});
			},
		})),
		{ name: "RecommendationStore" },
	),
);

export default RecommendationStore;
