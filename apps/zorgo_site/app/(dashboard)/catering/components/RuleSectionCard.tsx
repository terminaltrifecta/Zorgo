"use client";

import { useState } from "react";
import { Button, Input } from "@headlessui/react";
import { ChevronDown, Trash2, X } from "lucide-react";
import type { Rule, RuleComponent, RuleItem } from "@zorgo";
import { twMerge } from "tailwind-merge";
import SelectionSearch from "@/app/(dashboard)/menu/components/selectionSearch";

interface RuleSectionCardProps {
	rule: Rule;
	// Relative to the saved item: "unsaved" means this group has pending changes.
	saveState: "saved" | "unsaved";
	onChange: (rule: Rule) => void;
	onDelete: () => void;
}

function limitsSummary(rule: Rule): string {
	const { min_selection: min, max_selection: max } = rule;
	if (min > 0 && max && max === min) return `Choose ${min}`;
	if (min > 0 && max && max > min) return `Choose ${min}–${max}`;
	if (min > 0 && !max) return `Choose at least ${min}`;
	if (min === 0 && max) return `Up to ${max}`;
	return "Optional";
}

/**
 * One choice group of a catering item, rendered as a slim collapsible row.
 * Collapsed it summarizes the group and its saved state; expanded it edits the
 * group's options (rule items and rule components) as rows. Edits flow up via
 * onChange and are persisted by the page's Save action.
 */
export default function RuleSectionCard({
	rule,
	saveState,
	onChange,
	onDelete,
}: RuleSectionCardProps) {
	const items = rule.items ?? [];
	const components = rule.components ?? [];
	const optionCount = items.length + components.length;

	// New, empty groups open by default so there's somewhere to start typing.
	const [expanded, setExpanded] = useState(
		() => saveState === "unsaved" && optionCount === 0,
	);

	const handleAdd = (
		selection: RuleItem | RuleComponent,
		type: "item" | "component",
	) => {
		if (type === "item") {
			const ruleItem = selection as RuleItem;
			if (items.some((i) => i.item_id === ruleItem.item_id)) return;
			onChange({ ...rule, items: [...items, ruleItem] });
		} else {
			const ruleComponent = selection as RuleComponent;
			if (components.some((c) => c.component_id === ruleComponent.component_id))
				return;
			onChange({ ...rule, components: [...components, ruleComponent] });
		}
	};

	const handleItemUpcharge = (index: number, dollarValue: string) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		onChange({
			...rule,
			items: items.map((option, i) =>
				i === index ? { ...option, upcharge_price: cents } : option,
			),
		});
	};

	const handleComponentUpcharge = (index: number, dollarValue: string) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		onChange({
			...rule,
			components: components.map((option, i) =>
				i === index ? { ...option, upcharge_price: cents } : option,
			),
		});
	};

	return (
		<div className="rounded-xl border border-white/10 bg-lighterBg/40 overflow-hidden">
			{/* Collapsed header row */}
			<div className="flex items-center gap-3 p-3 sm:p-4">
				<button
					onClick={() => setExpanded((v) => !v)}
					className="flex flex-1 min-w-0 items-center gap-3 text-left"
				>
					<ChevronDown
						className={twMerge(
							"w-4 h-4 text-white/50 flex-shrink-0 transition-transform",
							expanded && "rotate-180",
						)}
					/>
					<div className="flex flex-col min-w-0">
						<span
							className={twMerge(
								"font-semibold truncate",
								!rule.group_name && "text-white/40 italic",
							)}
						>
							{rule.group_name || "Untitled choice group"}
						</span>
						<span className="text-xs text-white/50 truncate">
							{optionCount} {optionCount === 1 ? "option" : "options"} {"·"}{" "}
							{limitsSummary(rule)}
						</span>
					</div>
				</button>

				{/* Saved-state indicator */}
				<span
					className={twMerge(
						"flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
						saveState === "unsaved"
							? "bg-amber-400/15 text-amber-300"
							: "bg-emerald-400/15 text-emerald-300",
					)}
				>
					{saveState === "unsaved" ? "Unsaved" : "Saved"}
				</span>

				<Button
					onClick={onDelete}
					title="Delete choice group"
					className="p-2 rounded-lg hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors flex-shrink-0"
				>
					<Trash2 className="w-4 h-4" />
				</Button>
			</div>

			{/* Expanded editor */}
			{expanded && (
				<div className="flex flex-col gap-5 border-t border-white/10 p-4 sm:p-5">
					<div className="grid gap-2">
						<label className="text-sm font-medium text-white/60">
							Group name
						</label>
						<Input
							value={rule.group_name}
							onChange={(e) =>
								onChange({ ...rule, group_name: e.target.value })
							}
							placeholder="e.g. Choose your protein"
							className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
						/>
					</div>

					<div className="flex gap-4">
						<div className="grid gap-2 flex-1">
							<label className="text-sm font-medium text-white/60">
								Minimum selections
							</label>
							<Input
								type="number"
								min={0}
								placeholder="0"
								defaultValue={rule.min_selection || ""}
								onChange={(e) => {
									const v = e.target.value;
									onChange({
										...rule,
										min_selection: v === "" ? 0 : parseInt(v) || 0,
									});
								}}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<label className="text-sm font-medium text-white/60">
								Maximum selections
							</label>
							<Input
								type="number"
								min={1}
								placeholder="No limit"
								defaultValue={rule.max_selection ?? ""}
								onChange={(e) => {
									const v = e.target.value;
									onChange({
										...rule,
										max_selection: v === "" ? undefined : parseInt(v) || undefined,
									});
								}}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
					</div>

					{/* Option rows */}
					{optionCount === 0 ? (
						<p className="text-white/60 text-sm">
							No options yet — search below to add items or components
							customers can choose from.
						</p>
					) : (
						<div className="grid gap-2">
							{items.map((option, index) => (
								<OptionRow
									key={`item-${option.item_id}`}
									name={option.name}
									typeLabel="Item"
									upchargeCents={option.upcharge_price}
									onUpcharge={(value) => handleItemUpcharge(index, value)}
									onRemove={() =>
										onChange({
											...rule,
											items: items.filter((_, i) => i !== index),
										})
									}
								/>
							))}
							{components.map((option, index) => (
								<OptionRow
									key={`component-${option.component_id}`}
									name={option.name}
									typeLabel="Component"
									upchargeCents={option.upcharge_price}
									onUpcharge={(value) =>
										handleComponentUpcharge(index, value)
									}
									onRemove={() =>
										onChange({
											...rule,
											components: components.filter((_, i) => i !== index),
										})
									}
								/>
							))}
						</div>
					)}

					<SelectionSearch onSelect={handleAdd} />
				</div>
			)}
		</div>
	);
}

function OptionRow({
	name,
	typeLabel,
	upchargeCents,
	onUpcharge,
	onRemove,
}: {
	name: string;
	typeLabel: "Item" | "Component";
	upchargeCents: number;
	onUpcharge: (dollarValue: string) => void;
	onRemove: () => void;
}) {
	return (
		<div className="rounded-xl w-full bg-lighterBg border-2 border-transparent px-4 py-3 flex justify-between items-center gap-4">
			<div className="flex-1 min-w-0">
				<h3 className="font-semibold truncate text-sm">{name}</h3>
				<span className="text-xs text-white/50">{typeLabel}</span>
			</div>
			<div className="flex items-center gap-3">
				<div className="flex flex-col items-end gap-1">
					<span className="text-[10px] font-semibold uppercase tracking-wide text-white/40">
						Upcharge
					</span>
					<div className="relative">
						<span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50 text-sm">
							$
						</span>
						<Input
							type="number"
							min={0}
							step={0.01}
							placeholder="0.00"
							defaultValue={
								upchargeCents > 0 ? (upchargeCents / 100).toFixed(2) : ""
							}
							onChange={(e) => onUpcharge(e.target.value)}
							className="w-28 rounded-xl bg-primaryBg/60 border-2 border-transparent py-2 pl-7 pr-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
						/>
					</div>
				</div>
				<Button
					onClick={onRemove}
					title="Remove option"
					className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors"
				>
					<X className="w-4 h-4" />
				</Button>
			</div>
		</div>
	);
}
