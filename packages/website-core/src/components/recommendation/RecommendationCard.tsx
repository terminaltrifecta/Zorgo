"use client";

import * as React from "react";
import { Plus } from "iconoir-react";
import type {
	RecommendationResult,
	MenuItem,
} from "@zorgo/universal/interfaces";
import { SUPABASE_URL } from "@zorgo/universal/constants";
import { useMenu } from "../../hooks/useMenu";
import { useItemCustomization } from "../../hooks/useItemCustomization";

export interface RecommendationCardProps {
	recommendation: RecommendationResult;
	urlResolver?: (menuItem: MenuItem) => string;
}

export function RecommendationCard({
	recommendation,
	urlResolver,
}: RecommendationCardProps) {
	const { items: menuItems } = useMenu();
	const { navigateToCustomization } = useItemCustomization({ urlResolver });

	const menuItem = menuItems.find(
		(m: MenuItem) => m.base_item_id === recommendation.base_item_id,
	);

	if (!menuItem) {
		return null;
	}

	const imageUrl = menuItem.image_path
		? `${SUPABASE_URL}/storage/v1/object/public/${menuItem.image_path}`
		: null;

	const handleCustomize = (e?: React.MouseEvent) => {
		e?.stopPropagation();
		navigateToCustomization(menuItem, recommendation.item);
	};

	return (
		<button
			onClick={(e) => handleCustomize(e)}
			className="flex h-full w-full items-start gap-4 rounded-3xl border border-stone-200 bg-stone-50 px-4 py-4 text-left">
			{imageUrl && (
				<div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-stone-200">
					<img
						src={imageUrl}
						alt={recommendation.item.name}
						className="h-full w-full object-cover"
					/>
				</div>
			)}

			<div className="min-w-0 flex-1">
				<div className="flex items-start gap-4">
					<div className="min-w-0 flex-1">
						<div className="text-xs font-semibold uppercase tracking-widest text-stone-500">
							Suggested
						</div>
						<h3 className="mt-2 text-base font-semibold leading-tight text-stone-900 line-clamp-2">
							{recommendation.item.name}
						</h3>
					</div>

					<div
						className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-stone-100 text-stone-900 transition-colors hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 focus-visible:ring-offset-2"
						aria-label={`Customize ${recommendation.item.name}`}>
						<Plus width={18} height={18} strokeWidth={2.1} />
					</div>
				</div>

				<div className="mt-4 text-sm font-semibold tabular-nums text-stone-700">
					${(recommendation.item.price / 100).toFixed(2)}
				</div>
			</div>
		</button>
	);
}
