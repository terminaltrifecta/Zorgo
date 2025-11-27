"use client";

import { useMemo, useState, useEffect } from "react";
import { Button, DialogTitle, Input } from "@headlessui/react";
import { PlusIcon, Edit, CornerDownLeft, Trash, Save } from "lucide-react";
import type { Category, ItemVariant, MenuItem, Rule } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { twMerge } from "tailwind-merge";

/* -------------------------------------------------------------------------- */
/*                             Helper Functions                               */
/* -------------------------------------------------------------------------- */

function ruleMessage(rule: Rule): string {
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
/*                             Helper Components                              */
/* -------------------------------------------------------------------------- */

interface RuleButtonProps {
	rule: Rule;
	categoryName?: string;
	itemName?: string;
	variantName?: string;
	onClick?: (rule: Rule) => void;
	isItemRule?: boolean;
	isVariantRule?: boolean;
	readOnly?: boolean;
}

function RuleButton({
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
		subtext = `Only ${itemName || "item"}`;
	} else if (categoryName) {
		subtext = `Applies to all ${categoryName}`;
	}

	return (
		<Button
			className={twMerge(
				"rounded-xl w-full bg-gray-200 p-4 flex justify-between items-center",
				isVariantRule && "border border-zirple-100"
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

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface ItemVariantModalProps {
	item: MenuItem;
	variant?: ItemVariant; // Optional, if null/undefined, we are creating a new one
	category: Category;
}

export function ItemVariantModal({
	item,
	variant,
	category,
}: ItemVariantModalProps) {
	// --------------------------
	// State & Hooks
	// --------------------------
	const stack = useModalStore((store) => store.stack);

	const addVariant = MenuStore((state) => state.addVariant);
	const updateVariant = MenuStore((state) => state.updateVariant);
	const deleteVariant = MenuStore((state) => state.deleteVariant);

	// Initialize working variant
	const [workingVariant, setWorkingVariant] = useState<ItemVariant>(() => {
		if (variant) return { ...variant };
		return {
			item_id: Math.floor(Math.random() * 1000000), // Temp ID
			name: "",
			price: 0,
			components: [],
			rules: [],
		};
	});

	const [priceInput, setPriceInput] = useState(
		variant ? (variant.price / 100).toFixed(2) : ""
	);

	const isNew = !variant;

	// --------------------------
	// Derived Values
	// --------------------------
	const isModified = useMemo(() => {
		if (isNew) return true;
		return JSON.stringify(workingVariant) !== JSON.stringify(variant);
	}, [workingVariant, variant, isNew]);

	// --------------------------
	// Handlers
	// --------------------------
	const handlePriceChange = (val: string) => {
		setPriceInput(val);
		const num = parseFloat(val);
		if (!isNaN(num)) {
			setWorkingVariant({ ...workingVariant, price: Math.round(num * 100) });
		}
	};

	const openRuleModal = (rule?: Rule) => {
		useModalStore.getState().openModal({
			type: "RULE_MODAL",
			props: {
				modificationType: "variant",
				parentName: workingVariant.name,
				parentId: workingVariant.item_id,
				rule,
			},
		});
	};

	const handleSave = () => {
		if (isNew) {
			addVariant(workingVariant, item.base_item_id);
		} else {
			updateVariant(workingVariant, item.base_item_id);
		}
		useModalStore.getState().goBack();
	};

	const handleDelete = () => {
		if (variant) {
			deleteVariant(variant.item_id, item.base_item_id);
		}
		useModalStore.getState().goBack();
	};

	return (
		<div className="flex flex-col flex-1 min-h-0">
			{/* Header */}
			<div className="flex gap-4 justify-between pb-4">
				<div className="grid gap-4 justify-between items-start">
					<DialogTitle className="text-4xl font-bold">
						Customize Variant
					</DialogTitle>
					<div className="text-lg">
						Custom the item variant and the rules that come with it.
					</div>
				</div>
				<Button
					className="rounded-xl h-min bg-red-500 p-3 flex justify-between items-center text-white hover:bg-red-600 transition-colors"
					onClick={handleDelete}
				>
					<Trash />
				</Button>
			</div>

			{/* Scrollable Body */}
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8">
				{/* Basic Info Section */}
				<div className="grid gap-4">
					<div className="font-bold text-xl">Basic Info</div>

					{/* Parent Item (Read Only) */}
					<div className="grid gap-2">
						<div className="text-gray-600">Parent Item</div>
						<div className="w-full rounded-lg bg-gray-200 p-4 text-gray-700 cursor-default">
							{item.name}
						</div>
					</div>

					{/* Variant Name Input */}
					<div className="grid gap-2">
						<div className="text-gray-600">Variant Name</div>
						<div className="relative">
							<Input
								placeholder="e.g. Large"
								onChange={(e) =>
									setWorkingVariant({ ...workingVariant, name: e.target.value })
								}
								value={workingVariant.name}
								type="text"
								className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700 pr-40"
							/>
							<div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none">
								Shows as "{workingVariant.name || "Large"} {item.name}"
							</div>
						</div>
					</div>

					{/* Variant Price Input */}
					<div className="grid gap-2">
						<div className="text-gray-600">Variant Price (In $)</div>
						<Input
							placeholder="$0.00"
							onChange={(e) => handlePriceChange(e.target.value)}
							value={priceInput}
							type="number"
							step="0.01"
							className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700"
						/>
					</div>
				</div>

				{/* Rule Groups Section */}
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<h2 className="font-bold text-xl">Modification Groups</h2>
						<Button
							onClick={() => openRuleModal()}
							className="flex justify-between gap-2 p-2 px-4 bg-zirple-300 rounded-xl hover:bg-zirple-400 transition-colors"
						>
							<div className="text-white font-semibold">Add Modification</div>
							<PlusIcon className="text-white w-5 h-5" />
						</Button>
					</div>

					{/* Empty State */}
					{(workingVariant.rules?.length || 0) +
						(category.rules?.length || 0) +
						(item.rules?.length || 0) ===
						0 && (
						<div className="grid gap-2">
							<p className="text-gray-600">
								You currently don't have any modifications for this item,
								variant, or category.
							</p>
						</div>
					)}

					{/* Variant Rules (Editable) */}
					{workingVariant.rules &&
						workingVariant.rules.map((rule) => (
							<RuleButton
								key={rule.rule_id}
								rule={rule}
								variantName={workingVariant.name}
								isVariantRule={true}
								onClick={openRuleModal}
							/>
						))}

					{/* Item Rules (Read Only) */}
					{item.rules &&
						item.rules.map((rule) => (
							<RuleButton
								key={rule.rule_id}
								rule={rule}
								itemName={item.name}
								isItemRule={true}
								readOnly={true}
							/>
						))}

					{/* Category Rules (Read Only) */}
					{category.rules &&
						category.rules.map((rule) => (
							<RuleButton
								key={rule.rule_id}
								rule={rule}
								categoryName={category.name}
								readOnly={true}
							/>
						))}
				</div>
			</div>

			{/* Footer Actions */}
			<div className="flex gap-4 w-full py-4 shrink-0 bg-white">
				{stack.length > 1 && (
					<Button
						onClick={() => useModalStore.getState().goBack()}
						className={
							"flex gap-2 justify-center items-center w-1/3 max-w-32 p-4 text-gray-700 text-center rounded-xl bg-gray-200 hover:bg-gray-300 transition-colors"
						}
					>
						Return
						<CornerDownLeft className="w-5 h-5" />
					</Button>
				)}
				<Button
					className={twMerge(
						"p-6 text-white text-center rounded-xl flex-1",
						isModified ? "bg-zirple-300" : "bg-zirple-200"
					)}
					onClick={handleSave}
				>
					{isModified ? "Save and Exit" : "Exit"}
				</Button>
			</div>
		</div>
	);
}
