"use client";

import { useMemo, useEffect } from "react";
import {
	Button,
	Input,
	Menu,
	MenuButton,
	MenuItem,
	MenuItems,
} from "@headlessui/react";
import { MoreVertical, Settings, Trash, X } from "lucide-react";
import type { Rule, RuleItem, RuleComponent, MenuItem as MenuItemType, ScalingBehavior } from "@zorgo";
import { MenuStore, useModalStore, InventoryStore } from "@zorgo";
import SelectionSearch from "./selectionSearch";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import ModalBase from "@/components/ModalBase";
import { openScalingBehaviorModal } from "@/components/ModalMounter";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface RuleModalProps {
	modificationType?: "item" | "variant" | "category";
	parentName?: string;
	parentId?: number;
	rule?: Rule;
}

function getParentName(items: MenuItemType[], itemId: number): string | null {
	for (const item of items) {
		for (const variant of item.variants) {
			if (variant.item_id === itemId) {
				return item.name;
			}
		}
	}
	return null;
}

export function RuleModal({
	modificationType,
	parentName,
	parentId,
	rule,
}: RuleModalProps) {
	const goBack = useModalStore((state) => state.goBack);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const menuItems = MenuStore((state) => state.items);

	const workingRule = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData
	) as Rule | undefined;

	const isNew = !rule;

	useEffect(() => {
		if (!workingRule) {
			const fresh = rule ?? createDefaultRule(parentId, modificationType);
			setWorkingData(fresh);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const isModified = useMemo(() => {
		if (!workingRule) return false;
		if (isNew) return true;
		return JSON.stringify(workingRule) !== JSON.stringify(rule);
	}, [workingRule, rule, isNew]);

	const handleSave = async () => {
		if (isNew) {
			await MenuManagementStore.getState().createRule(workingRule!);
		} else {
			await MenuManagementStore.getState().updateRule(workingRule!);
		}
		goBack();
	};

	const handleDelete = async () => {
		if (rule && rule.rule_id) {
			await MenuManagementStore.getState().deleteRule(rule.rule_id);
		}
		goBack();
	};

	const handleDeleteOption = (index: number, type: "item" | "component") => {
		if (type === "item") {
			const newItems = [...(workingRule!.items || [])];
			newItems.splice(index, 1);
			setWorkingData({ ...workingRule!, items: newItems });
		} else {
			const newComponents = [...(workingRule!.components || [])];
			newComponents.splice(index, 1);
			setWorkingData({ ...workingRule!, components: newComponents });
		}
	};

	const handleAddSelection = (
		selection: RuleItem | RuleComponent,
		type: "item" | "component"
	) => {
		if (type === "item") {
			const ruleItem = selection as RuleItem;
			const exists = workingRule!.items?.some(
				(item) => item.item_id === ruleItem.item_id
			);
			if (exists) return;
			setWorkingData({
				...workingRule!,
				items: [...(workingRule!.items || []), ruleItem],
			});
		} else {
			const ruleComponent = selection as RuleComponent;
			const exists = workingRule!.components?.some(
				(comp) => comp.component_id === ruleComponent.component_id
			);
			if (exists) return;
			setWorkingData({
				...workingRule!,
				components: [...(workingRule!.components || []), ruleComponent],
			});
		}
	};

	const handleUpdateItemUpcharge = (index: number, dollarValue: string) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		const newItems = [...(workingRule!.items || [])] as RuleItem[];
		const currentItem = newItems[index];
		if (!currentItem) return;
		newItems[index] = { ...currentItem, upcharge_price: cents };
		setWorkingData({ ...workingRule!, items: newItems });
	};

	const handleUpdateComponentUpcharge = (index: number, dollarValue: string) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		const newComponents = [...(workingRule!.components || [])] as RuleComponent[];
		const currentComponent = newComponents[index];
		if (!currentComponent) return;
		newComponents[index] = { ...currentComponent, upcharge_price: cents };
		setWorkingData({ ...workingRule!, components: newComponents });
	};

	const handleScalingBehavior = (type: "item" | "component", index: number) => {
		const currentBehavior =
			type === "item"
				? (workingRule!.items?.[index]?.behavior ?? null)
				: (workingRule!.components?.[index]?.behavior ?? null);
		const label =
			type === "item"
				? (workingRule!.items?.[index]?.name ?? "")
				: (workingRule!.components?.[index]?.name ?? "");

		const ruleComponent = type === "component" ? workingRule!.components?.[index] : null;
		const fullComponent = ruleComponent
			? InventoryStore.getState().components.find((c) => c.id === ruleComponent.component_id)
			: null;

		openScalingBehaviorModal({
			behavior: currentBehavior,
			label,
			...(fullComponent && {
				measurementType: fullComponent.measurement_type ?? "count",
				displayUnit: fullComponent.display_unit ?? "",
				servingWeight: fullComponent.serving_weight,
			}),
			onSave: ({ behavior, measurementType, displayUnit, servingWeight }) => {
				// ScalingBehaviorModal is still on the stack at this point (index 0).
				// RuleModal is at index 1. We write directly to the store to update it.
				const store = useModalStore.getState();
				const currentRule = store.getWorkingData(1) as Rule;
				if (type === "item") {
					store.setWorkingData(
						{
							...currentRule,
							items: currentRule.items?.map((item, i) =>
								i === index ? { ...item, behavior: behavior ?? undefined } : item
							),
						},
						1,
					);
				} else {
					store.setWorkingData(
						{
							...currentRule,
							components: currentRule.components?.map((comp, i) =>
								i === index ? { ...comp, behavior: behavior ?? undefined } : comp
							),
						},
						1,
					);
					if (fullComponent && measurementType !== undefined) {
						InventoryStore.getState().updateComponent({
							...fullComponent,
							measurement_type: measurementType,
							display_unit: displayUnit,
							serving_weight: servingWeight,
						});
					}
				}
			},
		});
	};

	if (!workingRule) return null;

	return (
		<ModalBase
			title="Customize Modification"
			description="Customize the details of a modification."
			saveLabel={isModified ? "Save and Exit" : "Exit"}
			onSave={handleSave}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
				{/* Basic Info */}
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<div className="font-bold text-xl">Basic Info</div>
						<Button
							className="rounded-xl h-min bg-red-500 p-3 flex justify-between items-center text-white hover:bg-red-600 transition-colors"
							onClick={handleDelete}
						>
							<Trash className="w-5 h-5" />
						</Button>
					</div>

					<div className="flex gap-4">
						<div className="grid gap-2 flex-1">
							<div className="text-white/60">Modification Type</div>
							<Input
								readOnly
								value={modificationType || ""}
								className="w-full rounded-xl bg-lighterBg/60 p-4 text-white/80 cursor-default focus:outline-none"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<div className="text-white/60">Parent</div>
							<Input
								readOnly
								value={parentName || ""}
								className="w-full rounded-xl bg-lighterBg/60 p-4 text-white/80 cursor-default focus:outline-none"
							/>
						</div>
					</div>

					<div className="grid gap-2">
						<div className="text-white/60">Modification Name</div>
						<Input
							placeholder="e.g. Extra Flavor"
							onChange={(e) =>
								setWorkingData({ ...workingRule, group_name: e.target.value })
							}
							defaultValue={workingRule.group_name}
							type="text"
							className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
						/>
					</div>

					<div className="flex gap-4">
						<div className="grid gap-2 flex-1">
							<div className="text-white/60">Minimum Selections</div>
							<Input
								type="number"
								min={0}
								placeholder="0"
								value={workingRule.min_selection}
								onChange={(e) =>
									setWorkingData({
										...workingRule,
										min_selection: parseInt(e.target.value) || 0,
									})
								}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<div className="text-white/60">Maximum Selections</div>
							<Input
								type="number"
								min={1}
								placeholder="1"
								defaultValue={workingRule.max_selection}
								onChange={(e) =>
									setWorkingData({
										...workingRule,
										max_selection: parseInt(e.target.value) || 0,
									})
								}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<div className="text-white/60">Included Selections</div>
							<Input
								type="number"
								min={0}
								placeholder="0"
								value={workingRule.included_quantity ?? 0}
								onChange={(e) =>
									setWorkingData({
										...workingRule,
										included_quantity: parseInt(e.target.value) || 0,
									})
								}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>
					</div>
				</div>

				{/* Options */}
				<div className="grid gap-4">
					<h2 className="font-bold text-xl">Options</h2>

					<SelectionSearch onSelect={handleAddSelection} />

					{(!workingRule.items ||
						!workingRule.components ||
						(workingRule.items.length === 0 &&
							workingRule.components.length === 0)) && (
						<p className="text-white/60">
							No selections yet. Search above to add items or components.
						</p>
					)}

					{workingRule.items && workingRule.components && (
						<div className="grid gap-2">
							{workingRule.items.map((option, index) => (
								<OptionRow
									key={option.item_id || index}
									name={`${option.name} ${getParentName(menuItems, option.item_id) ?? ""}`}
									typeLabel="Item"
									upchargeCents={option.upcharge_price}
									behavior={option.behavior ?? null}
									onUpcharge={(v) => handleUpdateItemUpcharge(index, v)}
									onScalingBehavior={() => handleScalingBehavior("item", index)}
									onRemove={() => handleDeleteOption(index, "item")}
								/>
							))}

							{workingRule.components.map((option, index) => (
								<OptionRow
									key={option.component_id || index}
									name={option.name}
									typeLabel="Component"
									upchargeCents={option.upcharge_price}
									behavior={option.behavior ?? null}
									onUpcharge={(v) => handleUpdateComponentUpcharge(index, v)}
									onScalingBehavior={() => handleScalingBehavior("component", index)}
									onRemove={() => handleDeleteOption(index, "component")}
								/>
							))}
						</div>
					)}
				</div>
			</div>
		</ModalBase>
	);
}

/* -------------------------------------------------------------------------- */
/*                               OptionRow                                    */
/* -------------------------------------------------------------------------- */

function OptionRow({
	name,
	typeLabel,
	upchargeCents,
	behavior,
	onUpcharge,
	onScalingBehavior,
	onRemove,
}: {
	name: string;
	typeLabel: "Item" | "Component";
	upchargeCents: number;
	behavior: ScalingBehavior | null;
	onUpcharge: (dollarValue: string) => void;
	onScalingBehavior: () => void;
	onRemove: () => void;
}) {
	return (
		<div className="rounded-2xl w-full bg-lighterBg border-2 border-transparent p-4 flex justify-between items-center gap-4">
			<div className="flex-1 min-w-0">
				<h3 className="font-semibold truncate">{name}</h3>
				<span className="text-xs text-white/50">{typeLabel}</span>
			</div>
			<div className="flex items-center gap-2 shrink-0">
				{behavior ? (
					<button
						type="button"
						onClick={onScalingBehavior}
						className="flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/15 hover:text-white transition-colors"
						title="Edit scaling behavior"
					>
						<Settings className="w-3.5 h-3.5" />
						Custom Scaling
					</button>
				) : (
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
							className="w-24 rounded-xl bg-primaryBg/60 border-2 border-transparent py-2 pl-7 pr-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
						/>
					</div>
				)}

				<Menu as="div" className="relative">
					<MenuButton
						as={Button}
						className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-white transition-colors"
					>
						<MoreVertical className="w-4 h-4" />
					</MenuButton>
					<MenuItems
						anchor="bottom end"
						className="z-[9999] mt-1 w-52 rounded-xl bg-primaryBg border border-faintWhite shadow-xl overflow-hidden text-sm [--anchor-gap:4px]"
					>
						<MenuItem>
							<button
								type="button"
								onClick={onScalingBehavior}
								className="w-full flex items-center gap-3 px-4 py-3 text-white/80 hover:bg-lighterBg data-[focus]:bg-lighterBg transition-colors text-left"
							>
								<Settings className="w-4 h-4 shrink-0" />
								{behavior ? "Edit Custom Scaling" : "Add Custom Scaling"}
							</button>
						</MenuItem>
						<MenuItem>
							<button
								type="button"
								onClick={onRemove}
								className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 data-[focus]:bg-red-500/10 transition-colors text-left border-t border-white/5"
							>
								<X className="w-4 h-4 shrink-0" />
								Remove
							</button>
						</MenuItem>
					</MenuItems>
				</Menu>
			</div>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/*                             createDefaultRule                               */
/* -------------------------------------------------------------------------- */

function createDefaultRule(
	parentId?: number,
	modificationType?: "item" | "variant" | "category"
): Rule {
	return {
		rule_id: 0,
		base_item_id: modificationType === "item" ? parentId : undefined,
		item_id: modificationType === "variant" ? parentId : undefined,
		category_id: modificationType === "category" ? parentId : undefined,
		group_name: "",
		min_selection: 0,
		max_selection: undefined,
		included_quantity: 3,
		items: [],
		components: [],
	};
}
