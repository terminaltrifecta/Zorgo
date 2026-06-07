import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
	RecommendationRequest,
	RecommendationResponse,
	RecommendationBuckets,
	RecommendedItem,
} from "../interfaces";
import { API_BASE_URL } from "../constants";
import WebsiteCoreStore from "./WebsiteCoreStore";
import LogStore from "./LogStore";

export interface RecommendationState {
	recommendations: RecommendedItem[];
	buckets: RecommendationBuckets;
	response: RecommendationResponse | null;
	isLoading: boolean;
	error: string | null;
	lastFetchedAt: Date | null;

	fetchRecommendations: (request: RecommendationRequest) => Promise<void>;
	clear: () => void;
}

const emptyBuckets = (): RecommendationBuckets => ({
	top: [],
	discover: [],
	common: [],
});

const RecommendationStore = create<RecommendationState>()(
	devtools(
		immer((set) => ({
			recommendations: [],
			buckets: emptyBuckets(),
			response: null,
			isLoading: false,
			error: null,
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
					const buckets = payload.recommendations ?? emptyBuckets();

					set((state) => {
						state.buckets = buckets;
						state.recommendations = [
							...buckets.top,
							...buckets.discover,
							...buckets.common,
						];
						state.response = payload;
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

			clear: () => {
				set((state) => {
					state.recommendations = [];
					state.buckets = emptyBuckets();
					state.response = null;
					state.error = null;
					state.lastFetchedAt = null;
				});
			},
		})),
		{ name: "RecommendationStore" },
	),
);

export default RecommendationStore;
