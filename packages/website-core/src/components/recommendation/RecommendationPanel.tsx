import React from "react";
import { RecommendationCard } from "./RecommendationCard";
import { useRecommendations } from "../../hooks/useRecommendations";
import type { MenuItem } from "@zorgo/universal/interfaces";

export interface RecommendationPanelProps {
	urlResolver?: (menuItem: MenuItem) => string;
}

export function RecommendationPanel({
	urlResolver,
}: RecommendationPanelProps) {
	const { recommendations } = useRecommendations();

	if (!recommendations || recommendations.length === 0) {
		return null;
	}

	return (
		<section aria-label="Recommended items">
			<div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:mx-0 sm:px-0 hide-scrollbar">
				{recommendations.map((rec, i) => (
					<div
						key={`${rec.base_item_id}-${i}`}
						className="w-72 shrink-0 snap-start">
						<RecommendationCard
							recommendation={rec}
							urlResolver={urlResolver}
						/>
					</div>
				))}
			</div>
		</section>
	);
}
