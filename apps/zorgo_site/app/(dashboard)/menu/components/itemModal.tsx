"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import {
	Button,
	Combobox,
	ComboboxButton,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
	Input,
} from "@headlessui/react";
import { ChevronDown, PlusIcon } from "lucide-react";
import type { Category, ItemVariant, MenuItem, Rule } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import { openItemVariantModal } from "@/components/ModalMounter";
import ModalBase from "@/components/modalBase";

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
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const getWorkingData = useModalStore((state) => state.getWorkingData);
	const goBack = useModalStore((state) => state.goBack);

	const [query, setQuery] = useState("");

	// Initialize working item from cached data or create new
	const [workingItem, setWorkingItem] = useState<MenuItem>(() => {
		const cached = getWorkingData();
		if (cached) return cached;
		if (item) return { ...item };
		return {
			base_item_id: 0, // overridden by store
			name: "",
			franchise_id: 0, // overridden by store
			category_id: category?.category_id || 0,
			variants: [
				{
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
	const handleSave = useCallback(() => {
		console.log("saving working item: ", workingItem);

		if (!isModified) {
			// do nothing
		} else if (item) {
			MenuManagementStore.getState().updateBaseItem(workingItem);
		} else {
			MenuManagementStore.getState().createBaseItem(workingItem);
		}

		goBack();
	}, [goBack, workingItem, isModified, item]);

	const handleDelete = item
		? () => {
				MenuManagementStore.getState().deleteBaseItem(item.base_item_id);
			}
		: undefined;

	const openRuleModal = (rule?: Rule) => {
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

	const handlePriceChange = (val: string) => {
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

	// --------------------------
	// Effects
	// --------------------------
	// Sync working data to store for persistence
	useEffect(() => {
		setWorkingData(workingItem);
	}, [workingItem, setWorkingData]);

	return (
		<ModalBase
			title={item ? "Customize Your Item" : "Create New Item"}
			description="Customize your items, the rules that come in it, and its variants."
			saveLabel={isModified ? "Save and Exit" : "Exit"}
			onSave={handleSave}
			onDelete={handleDelete}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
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
								className="w-full rounded-lg border-2 p-4 outline-none data-[focus]:border-zirple-300"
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

							<ComboboxOptions
								anchor="bottom start"
								className="w-[var(--input-width)] border-2 border-gray-200 bg-white shadow-xl rounded-lg max-h-60 z-[9999] [--anchor-gap:8px]"
							>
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
							className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
						/>
					</div>

					{/* Price Input (Single Variant) */}
					{numVariants === 1 && (
						<div className="grid gap-2">
							<div className="text-gray-600">Item Price ($)</div>
							<Input
								placeholder={`$${(workingItem.variants[0]!.price / 100).toFixed(2)}`}
								onChange={(e) => handlePriceChange(e.target.value)}
								defaultValue={(workingItem.variants[0]!.price / 100).toFixed(2)}
								type="number"
								step="0.01"
								className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-zirple-300"
							/>
						</div>
					)}
				</div>

				{/* Variants Section */}
				{item && (
					<div className="grid gap-4">
						<div className="flex justify-between items-center">
							<h2 className="font-bold text-xl">Variants</h2>
							<Button
								onClick={() =>
									openItemVariantModal(workingItem, undefined, currentCategory)
								}
								className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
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
									<Button
										className="gap-2 transform rounded-xl w-full bg-gray-100 hover:bg-gray-200 transition shadow-md p-4 pr-10 md:pr-4 flex justify-between items-center"
										key={variant.item_id}
										onClick={() => {
											openItemVariantModal(
												workingItem,
												variant,
												currentCategory
											);
										}}
									>
										<div className="grid text-left">
											<h3 className="font-bold">{variant.name}</h3>
											<h4 className="text-gray-600">
												{"$" + (variant.price / 100).toFixed(2)}
											</h4>
										</div>

										<h3 className="text-gray-600">
											"{variant.name} {workingItem.name}"
										</h3>
									</Button>
								))}
							</div>
						)}
					</div>
				)}

				{/* Rules (Modifications) Section */}
				{item && (
					<div className="grid gap-4">
						<div className="flex justify-between items-center">
							<h2 className="font-bold text-xl">Modifications</h2>
							<Button
								onClick={() => openRuleModal()}
								className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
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
				)}
			</div>
		</ModalBase>
	);
}
