import React from "react";
import type { ItemVariant } from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";

interface VariantSelectorProps {
	variants: ItemVariant[];
	onSelect: (variant: ItemVariant) => void;
	itemName: string;
}

export function VariantSelector({
	variants,
	onSelect,
	itemName,
}: VariantSelectorProps) {
	return (
		<div className="w-full mb-4">
			<div className="mb-4">
				<div className="text-lg font-bold text-gray-800">{itemName}</div>
				<div className="text-sm text-gray-500">Select a type</div>
			</div>
			<div className="grid grid-cols-1 md:grid-cols-2 gap-2">
				{variants.map((variant) => (
					<button
						key={variant.item_id}
						onClick={() => onSelect(variant)}
						className="flex gap-4 items-center justify-between rounded-xl bg-white p-4 border-2 border-gray-200 hover:border-gray-400 transition text-left">
						<div className=" text-gray-800 capitalize mb-2">{variant.name}</div>

						{variant.display_price && (
							<div className="text-right font-semibold text-lg text-gray-800">
								${(variant.display_price / 100).toFixed(2)}
							</div>
						)}

						<div
							className={twMerge(
								"text-right font-semibold text-lg text-gray-800",
								variant.display_price &&
									variant.display_price < variant.price &&
									"text-green-500",
								variant.price && "line-through opacity-50",
							)}>
							${(variant.price / 100).toFixed(2)}
						</div>
					</button>
				))}
			</div>
		</div>
	);
}
