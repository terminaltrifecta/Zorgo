"use client";

import { useMemo, useState } from "react";
import {
	Button,
	Combobox,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
} from "@headlessui/react";
import { Check, Loader2, Plus, Search } from "lucide-react";
import type { MenuItem, Component, RuleItem, RuleComponent } from "@zorgo";
import { MenuStore, InventoryStore } from "@zorgo";
import { twMerge } from "tailwind-merge";

interface SelectionSearchProps {
	onSelect: (
		selection: RuleItem | RuleComponent,
		type: "item" | "component"
	) => void;
}

type CreateOption = { _create: true; name: string };
type ComboOption = { id: number; name: string } | CreateOption;

function isCreateOption(o: ComboOption): o is CreateOption {
	return "_create" in o;
}

export default function SelectionSearch({ onSelect }: SelectionSearchProps) {
	const items = MenuStore((state) => state.items);
	const components = InventoryStore((state) => state.components);
	const componentTypes = InventoryStore((state) => state.componentTypes);

	const [selectionType, setSelectionType] = useState<"item" | "component">("item");
	const [query, setQuery] = useState("");
	const [creating, setCreating] = useState(false);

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

	const currentOptions: { id: number; name: string }[] =
		selectionType === "item" ? itemOptions : components;

	const filteredOptions =
		query === ""
			? currentOptions
			: currentOptions.filter((option) =>
					option.name.toLowerCase().includes(query.toLowerCase())
				);

	const showCreate =
		selectionType === "component" &&
		query.trim().length > 0 &&
		filteredOptions.length === 0;

	const handleSelect = async (option: ComboOption | null) => {
		if (!option) return;

		if (isCreateOption(option)) {
			setCreating(true);
			try {
				const newComponent = await InventoryStore.getState().addComponent({
					id: 0,
					name: option.name,
					component_type_id: componentTypes[0]?.id ?? 0,
				});
				if (!newComponent) return;
				onSelect(
					{ component_id: newComponent.id, name: newComponent.name, quantity: 1, upcharge_price: 0 } satisfies RuleComponent,
					"component",
				);
			} finally {
				setCreating(false);
				setQuery("");
			}
			return;
		}

		if (selectionType === "item") {
			onSelect(
				{ item_id: option.id, name: option.name, quantity: 1, upcharge_price: 0 } satisfies RuleItem,
				"item",
			);
		} else {
			onSelect(
				{ component_id: option.id, name: option.name, quantity: 1, upcharge_price: 0 } satisfies RuleComponent,
				"component",
			);
		}
		setQuery("");
	};

	const handleTypeChange = (type: "item" | "component") => {
		setSelectionType(type);
		setQuery("");
	};

	return (
		<div className="grid gap-4">
			{/* Toggle */}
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

			{/* Combobox */}
			<Combobox
				value={null}
				onChange={handleSelect}
				onClose={() => setQuery("")}
				disabled={creating}
			>
				<div className="relative">
					{creating ? (
						<Loader2 className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40 z-10 animate-spin" />
					) : (
						<Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-white/40 z-10" />
					)}
					<ComboboxInput
						className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pl-12 shadow-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:opacity-50"
						placeholder={
							creating
								? "Creating…"
								: `Search ${selectionType === "item" ? "items" : "components"} to add...`
						}
						onChange={(e) => setQuery(e.target.value)}
						displayValue={() => query}
					/>
				</div>
				<ComboboxOptions
					anchor="bottom start"
					className="max-h-60 w-[var(--input-width)] overflow-auto rounded-xl bg-primaryBg border-2 border-faintWhite shadow-xl z-[9999] mt-2 [--anchor-gap:8px] text-white"
				>
					{filteredOptions.length === 0 && !showCreate && (
						<div className="p-4 text-white/60">
							{query === ""
								? `Start typing to search ${selectionType === "item" ? "items" : "components"}...`
								: "No results found"}
						</div>
					)}

					{filteredOptions.map((option) => (
						<ComboboxOption
							key={option.id}
							value={option}
							className="group flex items-center gap-2 p-4 cursor-pointer data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70"
						>
							<Check className="h-5 w-5 text-white invisible group-data-[selected]:visible" />
							<span className="text-white/90">{option.name}</span>
						</ComboboxOption>
					))}

					{showCreate && (
						<ComboboxOption
							value={{ _create: true, name: query.trim() } satisfies CreateOption}
							className="flex items-center gap-3 p-4 cursor-pointer data-[focus]:bg-lighterBg/70 border-t border-white/10"
						>
							<Plus className="h-4 w-4 text-white/60 shrink-0" />
							<span className="text-white/90">
								Create &ldquo;
								<span className="font-semibold">{query.trim()}</span>
								&rdquo; component
							</span>
						</ComboboxOption>
					)}
				</ComboboxOptions>
			</Combobox>
		</div>
	);
}
