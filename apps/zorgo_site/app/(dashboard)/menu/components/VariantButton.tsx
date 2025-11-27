"use client";

import { Button } from "@headlessui/react";
import { Edit } from "lucide-react";
import type { ItemVariant } from "@zorgo";

/* -------------------------------------------------------------------------- */
/*                              VariantButton                                 */
/* -------------------------------------------------------------------------- */

export interface VariantButtonProps {
	variant: ItemVariant;
	itemName: string;
	onClick: (variant: ItemVariant) => void;
}

export function VariantButton({
	variant,
	itemName,
	onClick,
}: VariantButtonProps) {
	return (
		<Button
			className="gap-2 transform rounded-xl w-full bg-gray-200 p-4 pr-10 md:pr-4 flex justify-between items-center"
			onClick={() => onClick(variant)}
		>
			<div className="grid text-left">
				<h3 className="font-bold">{variant.name}</h3>
				<h4 className="text-gray-600">
					{"$" + (variant.price / 100).toFixed(2)}
				</h4>
			</div>

			<h3 className="text-gray-600">
				"{variant.name} {itemName}"
			</h3>
			<Edit className="fixed md:relative top-2 right-2 md:top-0 md:right-0" />
		</Button>
	);
}

