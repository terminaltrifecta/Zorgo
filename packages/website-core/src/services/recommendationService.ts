import type {
	RecommendationRequest,
	RecommendationResponse,
} from "@zorgo/universal/interfaces";
import { API_BASE_URL } from "@zorgo/universal/constants";

export function createRecommendationService(config?: {
	apiBaseUrl?: string;
	apiKey?: string;
}) {
	const apiBaseUrl = config?.apiBaseUrl || API_BASE_URL;
	const apiKey = config?.apiKey;

	return {
		getRecommendations: async (
			request: RecommendationRequest,
		): Promise<RecommendationResponse> => {
			const response = await fetch(`${apiBaseUrl}/recommendations`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(apiKey && { "X-Zorgo-Api-Key": apiKey }),
				},
				body: JSON.stringify(request),
			});

			const payload = await response.json().catch(() => null);

			if (!response.ok) {
				const message =
					payload &&
					typeof payload === "object" &&
					"error" in payload &&
					typeof (payload as { error?: unknown }).error === "string"
						? (payload as { error: string }).error
						: `Server error: ${response.status}`;

				throw new Error(message);
			}

			return payload as RecommendationResponse;
		},
	};
}
