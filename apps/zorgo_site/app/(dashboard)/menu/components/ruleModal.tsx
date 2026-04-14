"use client";

import { useMemo, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import { Trash, X } from "lucide-react";
import type { Rule, RuleItem, RuleComponent, MenuItem } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import SelectionSearch from "./selectionSearch";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import ModalBase from "@/components/ModalBase";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface RuleModalProps {
	modificationType?: "item" | "variant" | "category";
	parentName?: string;
	parentId?: number;
	rule?: Rule;
}

function getParentName(items: MenuItem[], itemId: number): string | null {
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

	// Subscribe to workingData from store
	const workingRule = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData
	) as Rule | undefined;

	const isNew = !rule;

	// Initialize workingData once if empty
	useEffect(() => {
		if (!workingRule) {
			const fresh = rule ?? createDefaultRule(parentId, modificationType);
			setWorkingData(fresh);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- Intentional one-time initialization
	}, []);

	// Derived values - must be before the guard to maintain hook order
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
		newItems[index] = {
			item_id: currentItem.item_id,
			name: currentItem.name,
			quantity: currentItem.quantity,
			upcharge_price: cents,
		};
		setWorkingData({ ...workingRule!, items: newItems });
	};

	const handleUpdateComponentUpcharge = (
		index: number,
		dollarValue: string
	) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		const newComponents = [
			...(workingRule!.components || []),
		] as RuleComponent[];
		const currentComponent = newComponents[index];
		if (!currentComponent) return;
		newComponents[index] = {
			component_id: currentComponent.component_id,
			name: currentComponent.name,
			quantity: currentComponent.quantity,
			upcharge_price: cents,
		};
		setWorkingData({ ...workingRule!, components: newComponents });
	};

	// Guard while initializing
	if (!workingRule) return null;

	return (
		<ModalBase
			title="Customize Modification"
			description="Customize the details of a modification."
			saveLabel={isModified ? "Save and Exit" : "Exit"}
			onSave={handleSave}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
				{/* Basic Info Section */}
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

					{/* Row 1: Rule Type & Parent */}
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

					{/* Row 2: Rule Name */}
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

					{/* Row 3: Min & Max Selections */}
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
					</div>
				</div>

				{/* Options Section */}
				<div className="grid gap-4">
					<h2 className="font-bold text-xl">Options</h2>

					{/* Selection Search */}
					<SelectionSearch onSelect={handleAddSelection} />

					{(!workingRule.items ||
						!workingRule.components ||
						(workingRule.items.length === 0 &&
							workingRule.components.length === 0)) && (
							<p className="text-white/60">
								You do not have any selections added. Search above to add items or
								components that customers can choose from!
							</p>
						)}

					{/* List Options (Items and Components) */}
					{workingRule.items && workingRule.components && (
						<div className="grid gap-2">
							{workingRule.items.map((option, index) => (
								<div
									key={option.item_id || index}
									className="rounded-2xl w-full bg-lighterBg border-2 border-transparent p-4 flex justify-between items-center gap-4"
								>
									<div className="flex-1 min-w-0">
										<h3 className="font-semibold truncate">
											{option.name} {getParentName(menuItems, option.item_id)}
										</h3>
										<span className="text-xs text-white/50">Item</span>
									</div>
									<div className="flex items-center gap-2">
										<div className="relative">
											<span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50 text-sm">
												$
											</span>
											<Input
												type="number"
												min={0}
												step={0.01}
												placeholder="0.00"
												value={
													option.upcharge_price > 0
														? (option.upcharge_price / 100).toFixed(2)
														: ""
												}
												onChange={(e) =>
													handleUpdateItemUpcharge(index, e.target.value)
												}
												className="w-24 rounded-xl bg-primaryBg/60 border-2 border-transparent py-2 pl-7 pr-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
											/>
										</div>
										<Button
											onClick={() => handleDeleteOption(index, "item")}
											className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors"
										>
											<X className="w-4 h-4" />
										</Button>
									</div>
								</div>
							))}

							{workingRule.components.map((option, index) => (
								<div
									key={option.component_id || index}
									className="rounded-2xl w-full bg-lighterBg border-2 border-transparent p-4 flex justify-between items-center gap-4"
								>
									<div className="flex-1 min-w-0">
										<h3 className="font-semibold truncate">{option.name}</h3>
										<span className="text-xs text-white/50">Component</span>
									</div>
									<div className="flex items-center gap-2">
										<div className="relative">
											<span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50 text-sm">
												$
											</span>
											<Input
												type="number"
												min={0}
												step={0.01}
												placeholder="0.00"
												value={
													option.upcharge_price > 0
														? (option.upcharge_price / 100).toFixed(2)
														: ""
												}
												onChange={(e) =>
													handleUpdateComponentUpcharge(index, e.target.value)
												}
												className="w-24 rounded-xl bg-primaryBg/60 border-2 border-transparent py-2 pl-7 pr-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
											/>
										</div>
										<Button
											onClick={() => handleDeleteOption(index, "component")}
											className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors"
										>
											<X className="w-4 h-4" />
										</Button>
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			</div>
		</ModalBase>
	);
}

function createDefaultRule(
	parentId?: number,
	modificationType?: "item" | "variant" | "category"
): Rule {
	return {
		rule_id: 0, // will be set by the database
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
