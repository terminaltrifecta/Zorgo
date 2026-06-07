import React from "react";
import { RecommendationCard } from "./RecommendationCard";
import { useRecommendations } from "../../hooks/useRecommendations";
import type { MenuItem } from "@zorgo/universal/interfaces";

export interface RecommendationPanelProps {
	urlResolver?: (menuItem: MenuItem) => string;
}

export function RecommendationPanel({ urlResolver }: RecommendationPanelProps) {
	const { recommendations } = useRecommendations();

	if (!recommendations || recommendations.length === 0) {
		return null;
	}

	return (
		<section aria-label="Recommended items">
			<div className="flex pb-4 hide-scrollbar grid grid-cols-5 gap-4">
				{recommendations.map((rec, i) => (
					<div key={`${rec.itemId}-${rec.source}-${i}`} className="">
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
