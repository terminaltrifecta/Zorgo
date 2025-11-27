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
import { Check, ChevronDown } from "lucide-react";
import type { RuleItem, RuleComponent, MenuItem, Component } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { twMerge } from "tailwind-merge";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface SelectionModalProps {
	onAdd: (
		selection: RuleItem | RuleComponent,
		type: "item" | "component"
	) => void;
	parentName: string;
}

interface SelectionWorkingData {
	selectionType: "item" | "component";
	selectedItem: { id: number; name: string } | null;
	upchargePrice: string;
}

export function SelectionModal({ onAdd, parentName }: SelectionModalProps) {
	// --------------------------
	// State & Hooks
	// --------------------------
	const setConfig = useModalStore((state) => state.setConfig);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const getWorkingData = useModalStore((state) => state.getWorkingData);
	const goBack = useModalStore((state) => state.goBack);

	const items = MenuStore((state) => state.items);
	const components = MenuStore((state) => state.components);

	// Initialize from cached data or defaults
	const cachedData = getWorkingData() as SelectionWorkingData | undefined;

	const [selectionType, setSelectionType] = useState<"item" | "component">(
		cachedData?.selectionType ?? "item"
	);
	const [selectedItem, setSelectedItem] = useState<{
		id: number;
		name: string;
	} | null>(cachedData?.selectedItem ?? null);
	const [upchargePrice, setUpchargePrice] = useState<string>(
		cachedData?.upchargePrice ?? ""
	);
	const [query, setQuery] = useState("");

	// --------------------------
	// Derived Values
	// --------------------------

	// Flatten menu items to get all variants for the combobox
	const itemOptions = useMemo(() => {
		const options: { id: number; name: string }[] = [];
		items.forEach((menuItem: MenuItem) => {
			menuItem.variants.forEach((variant) => {
				options.push({
					id: variant.item_id,
					name: `${menuItem.name} - ${variant.name}`,
				});
			});
		});
		return options;
	}, [items]);

	// Component options for the combobox
	const componentOptions = useMemo(() => {
		return components.map((comp: Component) => ({
			id: comp.component_id,
			name: comp.name,
		}));
	}, [components]);

	// Current options based on selection type
	const currentOptions =
		selectionType === "item" ? itemOptions : componentOptions;

	// Filtered options based on search query
	const filteredOptions =
		query === ""
			? currentOptions
			: currentOptions.filter((option) =>
					option.name.toLowerCase().includes(query.toLowerCase())
				);

	// Check if form is valid
	const isValid = selectedItem !== null;

	// --------------------------
	// Handlers
	// --------------------------
	const handleAdd = useCallback(() => {
		if (!selectedItem) return;

		// Convert dollars to cents
		const upchargeCents = Math.round(parseFloat(upchargePrice || "0") * 100);

		if (selectionType === "item") {
			const ruleItem: RuleItem = {
				item_id: selectedItem.id,
				name: selectedItem.name,
				quantity: 1,
				upcharge_price: upchargeCents,
			};
			onAdd(ruleItem, "item");
		} else {
			const ruleComponent: RuleComponent = {
				component_id: selectedItem.id,
				name: selectedItem.name,
				quantity: 1,
				upcharge_price: upchargeCents,
			};
			onAdd(ruleComponent, "component");
		}

		goBack();
	}, [selectedItem, upchargePrice, selectionType, onAdd, goBack]);

	// Reset selection when type changes
	const handleTypeChange = (type: "item" | "component") => {
		setSelectionType(type);
		setSelectedItem(null);
		setQuery("");
	};

	// --------------------------
	// Effects
	// --------------------------
	// Sync working data to store for persistence
	useEffect(() => {
		setWorkingData({
			selectionType,
			selectedItem,
			upchargePrice,
		} as SelectionWorkingData);
	}, [selectionType, selectedItem, upchargePrice, setWorkingData]);

	// Update modal config
	useEffect(() => {
		setConfig({
			title: "Add Selection",
			description: "Add an item or component to this modification.",
			action: {
				label: "Add",
				onClick: handleAdd,
				disabled: !isValid,
				variant: isValid ? "modified" : "primary",
			},
		});
	}, [isValid, handleAdd, setConfig]);

	return (
		<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
			<div className="font-bold text-xl">Selection Info</div>

			{/* Parent Info */}
			<div className="flex gap-4">
				<div className="grid gap-2 flex-1">
					<div className="text-gray-600">Parent Name</div>
					<Input
						readOnly
						value={parentName}
						className="w-full rounded-lg bg-gray-200 p-4 text-gray-700 cursor-default focus:outline-none"
					/>
				</div>
			</div>

			{/* Selection Type Toggle */}
			<div className="grid gap-4">
				<div className="font-bold text-xl">Selection Type</div>
				<div className="flex gap-4">
					<Button
						onClick={() => handleTypeChange("item")}
						className={twMerge(
							"flex-1 p-4 rounded-xl font-semibold transition-colors",
							selectionType === "item"
								? "bg-zirple-300 text-white"
								: "bg-gray-200 text-gray-700 hover:bg-gray-300"
						)}
					>
						Item
					</Button>
					<Button
						onClick={() => handleTypeChange("component")}
						className={twMerge(
							"flex-1 p-4 rounded-xl font-semibold transition-colors",
							selectionType === "component"
								? "bg-zirple-300 text-white"
								: "bg-gray-200 text-gray-700 hover:bg-gray-300"
						)}
					>
						Component
					</Button>
				</div>
			</div>

			{/* Selection Combobox */}
			<div className="grid gap-4">
				<div className="font-bold text-xl">
					Select {selectionType === "item" ? "Item" : "Component"}
				</div>
				<Combobox
					value={selectedItem}
					onChange={setSelectedItem}
					onClose={() => setQuery("")}
				>
					<div className="relative">
						<ComboboxInput
							className="w-full rounded-lg border border-gray-500 bg-white p-4 pr-10 shadow-lg focus:outline-gray-700"
							displayValue={(option: { id: number; name: string } | null) =>
								option?.name || ""
							}
							onChange={(e) => setQuery(e.target.value)}
							placeholder={`Search ${selectionType === "item" ? "items" : "components"}...`}
						/>
						<ComboboxButton className="absolute inset-y-0 right-0 flex items-center pr-4">
							<ChevronDown className="h-5 w-5 text-gray-400" />
						</ComboboxButton>
					</div>
					<ComboboxOptions className="max-h-60 overflow-auto rounded-lg bg-white border border-gray-300 shadow-lg z-50">
						{filteredOptions.length === 0 && query !== "" ? (
							<div className="p-4 text-gray-500">No results found</div>
						) : (
							filteredOptions.map((option) => (
								<ComboboxOption
									key={option.id}
									value={option}
									className="group flex items-center gap-2 p-4 cursor-pointer data-[focus]:bg-gray-100"
								>
									<Check className="h-5 w-5 text-zirple-300 invisible group-data-[selected]:visible" />
									<span>{option.name}</span>
								</ComboboxOption>
							))
						)}
					</ComboboxOptions>
				</Combobox>
			</div>

			{/* Upcharge Price */}
			<div className="grid gap-4">
				<div className="font-bold text-xl">Upcharge Price</div>
				<div className="grid gap-2">
					<div className="text-gray-600">
						Additional cost for this selection (in dollars)
					</div>
					<div className="relative">
						<span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
							$
						</span>
						<Input
							type="number"
							min={0}
							step={0.01}
							placeholder="0.00"
							value={upchargePrice}
							onChange={(e) => setUpchargePrice(e.target.value)}
							className="w-full rounded-lg border border-gray-500 bg-white p-4 pl-8 shadow-lg focus:outline-gray-700"
						/>
					</div>
				</div>
			</div>
		</div>
	);
}
