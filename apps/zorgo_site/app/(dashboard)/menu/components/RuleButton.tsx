"use client";

import { Button } from "@headlessui/react";
import { Edit } from "lucide-react";
import type { Rule } from "@zorgo";
import { twMerge } from "tailwind-merge";

/* -------------------------------------------------------------------------- */
/*                             Helper Functions                               */
/* -------------------------------------------------------------------------- */

export function ruleMessage(rule: Rule): string {
	let message = "";

	if (rule.min_selection === 0 && rule.max_selection > 0) {
		message = "Select up to " + rule.max_selection;
	} else if (
		rule.min_selection > 0 &&
		rule.max_selection === rule.min_selection
	) {
		message = "Select " + rule.min_selection;
	} else if (
		rule.min_selection > 0 &&
		rule.max_selection > rule.min_selection &&
		rule.max_selection > 10
	) {
		message = "Select at least " + rule.min_selection;
	} else if (rule.max_selection <= 10) {
		message =
			"Select between " +
			rule.min_selection +
			" and " +
			rule.max_selection +
			".";
	}

	return message;
}

/* -------------------------------------------------------------------------- */
/*                               RuleButton                                   */
/* -------------------------------------------------------------------------- */

export interface RuleButtonProps {
	rule: Rule;
	categoryName?: string;
	itemName?: string;
	variantName?: string;
	onClick?: (rule: Rule) => void;
	isItemRule?: boolean;
	isVariantRule?: boolean;
	readOnly?: boolean;
}

export function RuleButton({
	rule,
	categoryName,
	itemName,
	variantName,
	onClick,
	isItemRule = false,
	isVariantRule = false,
}: RuleButtonProps) {
	const message = ruleMessage(rule);

	let subtext = "";
	if (isVariantRule) {
		subtext = `Only ${variantName || "this variant"}`;
	} else if (isItemRule) {
		subtext = itemName ? `Only ${itemName}` : "Applies to this item only";
	} else if (categoryName) {
		subtext = `Applies to all ${categoryName}`;
	}

	return (
		<Button
			className={twMerge(
				"rounded-xl w-full bg-gray-200 p-4 flex justify-between items-center",
				(isItemRule || isVariantRule) && "border border-zirple-100"
			)}
			onClick={() => onClick?.(rule)}
		>
			<div className="grid text-left">
				<h3 className="font-bold">{rule.group_name}</h3>
				<h4 className="text-gray-600">{message}</h4>
			</div>

			<h3 className="text-gray-600">{subtext}</h3>
			<Edit />
		</Button>
	);
}

