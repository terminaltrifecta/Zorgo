"use client";

import * as React from "react";
import { Plus, EditPencil } from "iconoir-react";
import type {
	RecommendationResult,
	MenuItem,
} from "@zorgo/universal/interfaces";
import { SUPABASE_URL } from "@zorgo/universal/constants";
import { useMenu } from "../../hooks/useMenu";
import { useRecommendations } from "../../hooks/useRecommendations";
import { useCart } from "../../hooks/useCart";
import { useItemCustomization } from "@/hooks/useItemCustomization";

export interface RecommendationCardProps {
	recommendation: RecommendationResult;
}

export function RecommendationCard({
	recommendation,
}: RecommendationCardProps) {
	const { items: menuItems } = useMenu();
	const { navigateToCustomization } = useItemCustomization();
	const { addItem } = useCart();

	const menuItem = menuItems.find(
		(m: MenuItem) => m.base_item_id === recommendation.base_item_id,
	);

	if (!menuItem) {
		return null;
	}

	const imageUrl = menuItem.image_path
		? `${SUPABASE_URL}/storage/v1/object/public/${menuItem.image_path}`
		: null;

	const handleAddDirectly = (e: React.MouseEvent) => {
		e.stopPropagation();
		// Add the item directly to cart
		addItem(recommendation.item);
	};

	const handleCustomize = () => {
		navigateToCustomization(menuItem, recommendation.item);
	};

	return (
		<div
			className="group relative bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col h-full"
			onClick={handleCustomize}>
			{imageUrl ? (
				<div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
					<img
						src={imageUrl}
						alt={recommendation.item.name}
						className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
					/>
				</div>
			) : (
				<div className="aspect-[4/3] w-full bg-slate-100 flex items-center justify-center">
					<span className="text-slate-400 font-medium">No Image</span>
				</div>
			)}

			<div className="p-4 flex flex-col flex-1">
				<div className="flex justify-between items-start gap-2 mb-2">
					<h3 className="font-semibold text-slate-900 leading-tight line-clamp-2">
						{recommendation.item.name}
					</h3>
					<span className="font-medium text-slate-700 tabular-nums shrink-0">
						${(recommendation.item.price / 100).toFixed(2)}
					</span>
				</div>

				<div className="mt-auto pt-4 flex gap-2">
					<button
						type="button"
						onClick={handleAddDirectly}
						className="flex-1 flex items-center justify-center gap-1.5 bg-black text-white px-3 py-2 rounded-lg font-medium text-sm hover:bg-slate-800 transition-colors">
						<Plus width={18} height={18} strokeWidth={2} />
						Add
					</button>
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							handleCustomize();
						}}
						className="flex items-center justify-center bg-slate-100 text-slate-700 px-3 py-2 rounded-lg hover:bg-slate-200 transition-colors"
						aria-label="Customize">
						<EditPencil width={18} height={18} strokeWidth={2} />
					</button>
				</div>
			</div>
		</div>
	);
}
