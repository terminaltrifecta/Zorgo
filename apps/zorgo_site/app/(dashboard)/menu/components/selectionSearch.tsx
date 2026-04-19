"use client";

import { useMemo, useState } from "react";
import {
	Button,
	Combobox,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
} from "@headlessui/react";
import { Check, Search } from "lucide-react";
import type { MenuItem, Component, RuleItem, RuleComponent } from "@zorgo";
import { MenuStore, ComponentIngredientStore } from "@zorgo";
import { twMerge } from "tailwind-merge";

interface SelectionSearchProps {
	onSelect: (
		selection: RuleItem | RuleComponent,
		type: "item" | "component"
	) => void;
}

export default function SelectionSearch({ onSelect }: SelectionSearchProps) {
	const items = MenuStore((state) => state.items);
	const components = ComponentIngredientStore((state) => state.components);

	const [selectionType, setSelectionType] = useState<"item" | "component">(
		"item"
	);
	const [query, setQuery] = useState("");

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

	// Current options based on selection type
	const currentOptions = selectionType === "item" ? itemOptions : components;

	// Filtered options based on search query
	const filteredOptions =
		query === ""
			? currentOptions
			: currentOptions.filter((option) =>
					option.name.toLowerCase().includes(query.toLowerCase())
				);

	// Handle selection
	const handleSelect = (option: { id: number; name: string } | null) => {
		if (!option) return;

		if (selectionType === "item") {
			const ruleItem: RuleItem = {
				item_id: option.id,
				name: option.name,
				quantity: 1,
				upcharge_price: 0,
			};
			onSelect(ruleItem, "item");
		} else {
			const ruleComponent: RuleComponent = {
				component_id: option.id,
				name: option.name,
				quantity: 1,
				upcharge_price: 0,
			};
			onSelect(ruleComponent, "component");
		}

		// Clear query after selection
		setQuery("");
	};

	// Reset query when type changes
	const handleTypeChange = (type: "item" | "component") => {
		setSelectionType(type);
		setQuery("");
	};

	return (
		<div className="grid gap-4">
			{/* Toggle Buttons */}
			<div className="flex gap-2 rounded-full bg-lighterBg/60 p-2">
				<Button
					onClick={() => handleTypeChange("item")}
					className={twMerge(
						"flex-1 px-4 py-2 rounded-full font-semibold transition-colors text-sm",
						selectionType === "item"
							? "bg-lighterBg text-white"
							: "text-white/60 hover:text-white hover:bg-white/10"
					)}
				>
					Items
				</Button>
				<Button
					onClick={() => handleTypeChange("component")}
					className={twMerge(
						"flex-1 px-4 py-2 rounded-full font-semibold transition-colors text-sm",
						selectionType === "component"
							? "bg-lighterBg text-white"
							: "text-white/60 hover:text-white hover:bg-white/10"
					)}
				>
					Components
				</Button>
			</div>

			{/* Search Combobox */}
			<Combobox
				value={null}
				onChange={handleSelect}
				onClose={() => setQuery("")}
			>
				<div className="relative">
					<Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40 z-10" />
					<ComboboxInput
						className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 shadow-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
						placeholder={`Search ${selectionType === "item" ? "items" : "components"} to add...`}
						onChange={(e) => setQuery(e.target.value)}
						displayValue={() => query}
					/>
				</div>
				<ComboboxOptions
					anchor="bottom start"
					className="max-h-60 w-[var(--input-width)] overflow-auto rounded-xl bg-primaryBg border-2 border-faintWhite shadow-xl z-[9999] mt-2 [--anchor-gap:8px] text-white"
				>
					{filteredOptions.length === 0 && query !== "" ? (
						<div className="p-4 text-white/60">No results found</div>
					) : filteredOptions.length === 0 && query === "" ? (
						<div className="p-4 text-white/60">
							Start typing to search{" "}
							{selectionType === "item" ? "items" : "components"}...
						</div>
					) : (
						filteredOptions.map((option) => (
							<ComboboxOption
								key={option.id}
								value={option}
								className="group flex items-center gap-2 p-4 cursor-pointer data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70"
							>
								<Check className="h-5 w-5 text-white invisible group-data-[selected]:visible" />
								<span className="text-white/90">{option.name}</span>
							</ComboboxOption>
						))
					)}
				</ComboboxOptions>
			</Combobox>
		</div>
	);
}
