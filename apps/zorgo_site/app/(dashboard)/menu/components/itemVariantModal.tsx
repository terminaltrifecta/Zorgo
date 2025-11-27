"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Button, Input } from "@headlessui/react";
import { PlusIcon, Trash } from "lucide-react";
import type { Category, ItemVariant, MenuItem, Rule } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";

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
	const setConfig = useModalStore((state) => state.setConfig);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const getWorkingData = useModalStore((state) => state.getWorkingData);
	const goBack = useModalStore((state) => state.goBack);

	const addVariant = MenuStore((state) => state.addVariant);
	const updateVariant = MenuStore((state) => state.updateVariant);
	const deleteVariant = MenuStore((state) => state.deleteVariant);

	// Initialize working variant from cached data or create new
	const [workingVariant, setWorkingVariant] = useState<ItemVariant>(() => {
		const cached = getWorkingData();
		if (cached) return cached;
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

	const handleSave = useCallback(() => {
		if (isNew) {
			addVariant(workingVariant, item.base_item_id);
		} else {
			updateVariant(workingVariant, item.base_item_id);
		}
		goBack();
	}, [
		isNew,
		addVariant,
		updateVariant,
		workingVariant,
		item.base_item_id,
		goBack,
	]);

	const handleDelete = () => {
		if (variant) {
			deleteVariant(variant.item_id, item.base_item_id);
		}
		goBack();
	};

	// --------------------------
	// Effects
	// --------------------------
	// Sync working data to store for persistence
	useEffect(() => {
		setWorkingData(workingVariant);
	}, [workingVariant, setWorkingData]);

	// Update modal config
	useEffect(() => {
		setConfig({
			title: "Customize Variant",
			description:
				"Customize the item variant and the rules that come with it.",
			action: {
				label: isModified ? "Save and Exit" : "Exit",
				onClick: handleSave,
				variant: isModified ? "modified" : "primary",
			},
		});
	}, [isModified, handleSave, setConfig]);

	return (
		<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
			{/* Basic Info Section */}
			<div className="grid gap-4">
				<div className="flex justify-between items-center">
					<div className="font-bold text-xl">Basic Info</div>
					{/* Delete button kept in body */}
					<Button
						className="rounded-xl h-min bg-red-500 p-3 flex justify-between items-center text-white hover:bg-red-600 transition-colors"
						onClick={handleDelete}
					>
						<Trash className="w-5 h-5" />
					</Button>
				</div>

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
							You currently don't have any modifications for this item, variant,
							or category.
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
	);
}
