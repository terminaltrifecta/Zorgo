"use client";

import { useMemo, useState } from "react";
import {
	Button,
	Combobox,
	ComboboxButton,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
	DialogTitle,
	Input,
} from "@headlessui/react";
import { ChevronDown, PlusIcon, Edit, CornerDownLeft } from "lucide-react";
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
	onClick: (rule: Rule) => void;
	isItemRule?: boolean;
}

function RuleButton({
	rule,
	categoryName,
	onClick,
	isItemRule = false,
}: RuleButtonProps) {
	const message = ruleMessage(rule);
	const subtext = isItemRule
		? `Applies to this item only`
		: `Applies to all ${categoryName}`;

	return (
		<Button
			className={twMerge(
				"rounded-xl w-full bg-gray-200 p-4 flex justify-between items-center",
				isItemRule && "border border-zirple-100"
			)}
			onClick={() => onClick(rule)}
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

interface VariantButtonProps {
	variant: ItemVariant;
	itemName: string;
	onClick: (variant: ItemVariant) => void;
}

function VariantButton({ variant, itemName, onClick }: VariantButtonProps) {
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
			<Edit className="fixed md:relative top-2 right-2 md:top-0 md:right-0"/>
		</Button>
	);
}

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface ItemModalProps {
	item?: MenuItem;
	category?: Category;
}

export function ItemModal({ item, category }: ItemModalProps) {
	// --------------------------
	// State & Hooks
	// --------------------------
	const categories = MenuStore((state) => state.categories);
	const stack = useModalStore((store) => store.stack);

	const [query, setQuery] = useState("");

	// Initialize working item with provided item or default values
	const [workingItem, setWorkingItem] = useState<MenuItem>(() => {
		if (item) return item;
		return {
			base_item_id: Math.floor(Math.random() * 1000000), // Temp ID
			name: "",
			franchise_id: 0, // Should be set properly in a real app context if needed
			category_id: category?.category_id || 0,
			variants: [
				{
					item_id: Math.floor(Math.random() * 1000000), // Temp ID
					name: "Standard",
					price: 0,
					components: [],
					rules: [],
				},
			],
			rules: [],
		};
	});

	// --------------------------
	// Derived Values
	// --------------------------
	const filteredCategories = categories.filter((c) =>
		c.name.toLowerCase().includes(query.toLowerCase())
	);

	const numVariants = workingItem.variants.length;

	const isModified = useMemo(() => {
		if (!item) return true; // Always considered modified if creating new
		return JSON.stringify(workingItem) !== JSON.stringify(item);
	}, [workingItem, item]);

	const currentCategory = useMemo(() => {
		return (
			categories.find((c) => c.category_id === workingItem.category_id) ||
			category ||
			({ name: "Select a Category", rules: [] } as unknown as Category)
		);
	}, [categories, workingItem.category_id, category]);

	// --------------------------
	// Handlers
	// --------------------------
	const openRuleModal = (rule?: Rule) => {
		// null rule = creating new one
		useModalStore.getState().openModal({
			type: "RULE_MODAL",
			props: {
				modificationType: "item",
				parentName: workingItem.name,
				parentId: workingItem.base_item_id,
				rule,
			},
		});
	};

	const openItemVariantModal = (variant?: ItemVariant) => {
		// null variant = creating new one
		useModalStore.getState().openModal({
			type: "ITEM_VARIANT_MODAL",
			props: { item, variant, category },
		});
	};

	const handlePriceChange = (val: string) => {
		// Only allows price editing if there is exactly 1 variant
		if (numVariants !== 1) return;

		const num = parseFloat(val);
		const newPrice = !isNaN(num) ? Math.round(num * 100) : 0;

		setWorkingItem((prev) => {
			if (!prev.variants[0]) return prev;

			const updatedVariant: ItemVariant = {
				...prev.variants[0],
				price: newPrice,
			};

			return {
				...prev,
				variants: [updatedVariant],
			};
		});
	};

	function handleSave() {
		useModalStore.getState().goBack();
	}

	return (
		<div className="flex flex-col flex-1 min-h-0">
			{/* Header */}
			<div className="flex flex-col sticky top-0 gap-4 pb-4">
				<DialogTitle className="text-4xl font-bold">
					{item ? "Customize Your Item" : "Create New Item"}
				</DialogTitle>
				<div className="text-lg">
					Customize your items, the rules that come in it, and its variants.
				</div>
			</div>

			{/* body */}
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8">
				{/* Item Info Section */}
				<div className="flex flex-col gap-4">
					<div className="font-bold text-xl">Item Info</div>

					{/* Category Selection */}
					<div className="grid gap-2">
						<div className="text-gray-600">Category</div>

						<Combobox
							as="div"
							className="relative"
							value={workingItem.category_id}
							onChange={(input: number | null) => {
								input && setWorkingItem({ ...workingItem, category_id: input });
							}}
							onClose={() => setQuery("")}
						>
							<ComboboxInput
								className="w-full rounded-lg border-2 p-4 outline-none data-[focus]:border-gray-700"
								aria-label="Category"
								displayValue={(category_id: number) =>
									categories.find((c) => c.category_id === category_id)?.name ||
									"No category found"
								}
								onChange={(event) => setQuery(event.target.value)}
							/>

							<ComboboxButton className="group absolute inset-y-0 right-8">
								<ChevronDown />
							</ComboboxButton>

							<ComboboxOptions className="absolute w-full border-2 border-gray-700 bg-white mt-4 shadow-lg rounded-lg max-h-60 z-10">
								{filteredCategories.length === 0 && query !== "" ? (
									<div className="relative cursor-default select-none p-4 text-gray-700">
										Nothing found.
									</div>
								) : (
									filteredCategories.map((category) => (
										<ComboboxOption
											key={category.category_id}
											value={category.category_id}
											className="cursor-default items-center rounded-md p-4 select-none data-[focus]:bg-gray-200"
										>
											{category.name}
										</ComboboxOption>
									))
								)}
							</ComboboxOptions>
						</Combobox>
					</div>

					{/* Name Input */}
					<div className="grid gap-2">
						<div className="text-gray-600">Item Name</div>
						<Input
							placeholder="Enter Item Name"
							onChange={(e) =>
								setWorkingItem({ ...workingItem, name: e.target.value })
							}
							value={workingItem.name}
							type="text"
							className="w-full rounded-lg border-2 bg-white p-4 focus:outline-gray-700"
						/>
					</div>

					{/* Price Input (Single Variant) */}
					{numVariants === 1 && (
						<div className="grid gap-2">
							<div className="text-gray-600">Item Price</div>
							<Input
								placeholder={
									workingItem.variants[0]
										? `${(workingItem.variants[0].price / 100).toFixed(2)}`
										: "0.00"
								}
								onChange={(e) => handlePriceChange(e.target.value)}
								defaultValue={
									workingItem.variants[0] &&
									(workingItem.variants[0].price / 100).toFixed(2)
								}
								type="number"
								step="0.01"
								className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700"
							/>
						</div>
					)}
				</div>

				{/* Variants Section */}
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<h2 className="font-bold text-xl">Variants</h2>
						<Button
							onClick={() => openItemVariantModal()}
							className="flex justify-between gap-4 p-2 px-4 bg-zirple-300 rounded-xl"
						>
							<PlusIcon className="text-white" />
						</Button>
					</div>

					{numVariants === 1 && (
						<p className="text-gray-600">
							You currently only have one variant. Add variants to express new
							sizes or types of an item!
						</p>
					)}

					{numVariants > 1 && (
						<div className="grid gap-4">
							{workingItem.variants.map((variant) => (
								<VariantButton
									key={variant.item_id}
									variant={variant}
									itemName={workingItem.name}
									onClick={openItemVariantModal}
								/>
							))}
						</div>
					)}
				</div>

				{/* Rules (Modifications) Section */}
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<h2 className="font-bold text-xl">Modifications</h2>
						<Button
							onClick={() => openRuleModal()}
							className="flex justify-between gap-4 p-2 px-4 bg-zirple-300 rounded-xl"
						>
							<PlusIcon className="text-white" />
						</Button>
					</div>

					{/* Empty State */}
					{(workingItem.rules?.length || 0) +
						(currentCategory.rules?.length || 0) ===
						0 && (
						<div className="grid gap-2">
							<p className="text-gray-600">
								You currently don't have any modifications for this item or
								category.
							</p>
						</div>
					)}

					{/* Item Rules */}
					{workingItem.rules && (
						<div className="grid gap-4">
							{workingItem.rules.map((rule) => (
								<RuleButton
									key={rule.rule_id}
									rule={rule}
									categoryName={currentCategory.name}
									onClick={openRuleModal}
									isItemRule={true}
								/>
							))}
						</div>
					)}

					{/* Category Rules */}
					{currentCategory.rules && (
						<div className="grid gap-4">
							{currentCategory.rules.map((rule) => (
								<RuleButton
									key={rule.rule_id}
									rule={rule}
									categoryName={currentCategory.name}
									onClick={openRuleModal}
								/>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Footer Actions */}
			<div className="flex gap-4 w-full py-4 bg-white">
				{stack.length > 1 && (
					<Button
						className={
							"flex gap-4 justify-center w-1/3 max-w-24 p-6 text-white text-center rounded-xl bg-gray-200 border border-gray-300"
						}
						onClick={() => useModalStore.getState().goBack()}
					>
						Exit
						<CornerDownLeft />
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
