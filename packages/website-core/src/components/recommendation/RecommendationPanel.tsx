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
			<div className="flex flex-col md:flex-row pb-4 hide-scrollbar gap-4 justify-center mx-auto">
				{recommendations.map((rec, i) => (
					<div key={`${rec.base_item_id}-${i}`} className="">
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
