"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Button, Input } from "@headlessui/react";
import { Trash, X } from "lucide-react";
import type { Rule, RuleItem, RuleComponent } from "@zorgo";
import { useModalStore } from "@zorgo";
import SelectionSearch from "./selectionSearch";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import ModalBase from "@/components/modalBase";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface RuleModalProps {
	modificationType: "item" | "variant" | "category";
	parentName: string; // Name of the parent item/variant/category
	parentId: number; // ID for rule assignment
	rule?: Rule; // Optional, if null/undefined, we are creating a new one
}

export function RuleModal({
	modificationType,
	parentName,
	parentId,
	rule,
}: RuleModalProps) {
	// --------------------------
	// State & Hooks
	// --------------------------
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const getWorkingData = useModalStore((state) => state.getWorkingData);
	const goBack = useModalStore((state) => state.goBack);

	const addRule = MenuManagementStore((state) => state.createRule);
	const updateRule = MenuManagementStore((state) => state.updateRule);
	const deleteRule = MenuManagementStore((state) => state.deleteRule);

	// Initialize working rule from cached data or create new
	const [workingRule, setWorkingRule] = useState<Rule>(() => {
		const cached = getWorkingData();
		if (cached) return cached;
		if (rule) return { ...rule };
		return {
			rule_id: Math.floor(Math.random() * 1000000), // Temp ID
			item_id: parentId,
			group_name: "",
			min_selection: 0,
			max_selection: 1,
			included_quantity: 0,
			items: [],
			components: [],
		};
	});

	const isNew = !rule;

	const isModified = useMemo(() => {
		if (isNew) return true;
		return JSON.stringify(workingRule) !== JSON.stringify(rule);
	}, [workingRule, rule, isNew]);

	const handleSave = useCallback(() => {
		if (isNew) {
			addRule(workingRule);
		} else {
			updateRule(workingRule);
		}
		goBack();
	}, [isNew, addRule, updateRule, workingRule, goBack]);

	const handleDelete = () => {
		if (rule) {
			deleteRule(rule.rule_id);
		}
		goBack();
	};

	const handleDeleteOption = (index: number, type: "item" | "component") => {
		if (type === "item") {
			const newItems = [...(workingRule.items || [])];
			newItems.splice(index, 1);
			setWorkingRule({ ...workingRule, items: newItems });
		} else {
			const newComponents = [...(workingRule.components || [])];
			newComponents.splice(index, 1);
			setWorkingRule({ ...workingRule, components: newComponents });
		}
	};

	const handleAddSelection = (
		selection: RuleItem | RuleComponent,
		type: "item" | "component"
	) => {
		if (type === "item") {
			const ruleItem = selection as RuleItem;
			// Check if already exists
			const exists = workingRule.items?.some(
				(item) => item.item_id === ruleItem.item_id
			);
			if (exists) return;
			setWorkingRule({
				...workingRule,
				items: [...(workingRule.items || []), ruleItem],
			});
		} else {
			const ruleComponent = selection as RuleComponent;
			// Check if already exists
			const exists = workingRule.components?.some(
				(comp) => comp.component_id === ruleComponent.component_id
			);
			if (exists) return;
			setWorkingRule({
				...workingRule,
				components: [...(workingRule.components || []), ruleComponent],
			});
		}
	};

	const handleUpdateItemUpcharge = (index: number, dollarValue: string) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		const newItems = [...(workingRule.items || [])] as RuleItem[];
		const currentItem = newItems[index];
		if (!currentItem) return;
		newItems[index] = {
			item_id: currentItem.item_id,
			name: currentItem.name,
			quantity: currentItem.quantity,
			upcharge_price: cents,
		};
		setWorkingRule({ ...workingRule, items: newItems });
	};

	const handleUpdateComponentUpcharge = (
		index: number,
		dollarValue: string
	) => {
		const cents = Math.round(parseFloat(dollarValue || "0") * 100);
		const newComponents = [
			...(workingRule.components || []),
		] as RuleComponent[];
		const currentComponent = newComponents[index];
		if (!currentComponent) return;
		newComponents[index] = {
			component_id: currentComponent.component_id,
			name: currentComponent.name,
			quantity: currentComponent.quantity,
			upcharge_price: cents,
		};
		setWorkingRule({ ...workingRule, components: newComponents });
	};

	// Sync working data to store for persistence
	useEffect(() => {
		setWorkingData(workingRule);
	}, [workingRule, setWorkingData]);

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
						{/* Delete button kept in body */}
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
							<div className="text-gray-600">Modification Type</div>
							<Input
								readOnly
								value={modificationType}
								className="w-full rounded-lg bg-gray-200 p-4 text-gray-700 cursor-default focus:outline-none"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<div className="text-gray-600">Parent</div>
							<Input
								readOnly
								value={parentName}
								className="w-full rounded-lg bg-gray-200 p-4 text-gray-700 cursor-default focus:outline-none"
							/>
						</div>
					</div>

					{/* Row 2: Rule Name */}
					<div className="grid gap-2">
						<div className="text-gray-600">Modification Name</div>
						<Input
							placeholder="e.g. Extra Flavor"
							onChange={(e) =>
								setWorkingRule({ ...workingRule, group_name: e.target.value })
							}
							value={workingRule.group_name}
							type="text"
							className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700"
						/>
					</div>

					{/* Row 3: Min & Max Selections */}
					<div className="flex gap-4">
						<div className="grid gap-2 flex-1">
							<div className="text-gray-600">Minimum Selections</div>
							<Input
								type="number"
								min={0}
								placeholder="0"
								value={workingRule.min_selection}
								onChange={(e) =>
									setWorkingRule({
										...workingRule,
										min_selection: parseInt(e.target.value) || 0,
									})
								}
								className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700"
							/>
						</div>
						<div className="grid gap-2 flex-1">
							<div className="text-gray-600">Maximum Selections</div>
							<Input
								type="number"
								min={1}
								placeholder="1"
								value={workingRule.max_selection}
								onChange={(e) =>
									setWorkingRule({
										...workingRule,
										max_selection: parseInt(e.target.value) || 0,
									})
								}
								className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-gray-700"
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
						(workingRule.items.length == 0 &&
							workingRule.components.length === 0)) && (
						<p className="text-gray-600">
							You do not have any selections added. Search above to add items or
							components that customers can choose from!
						</p>
					)}

					{/* List Options (Items and Components) */}
					{workingRule.items && workingRule.components && (
						<div className="grid gap-2">
							{workingRule.items?.map((option, index) => (
								<div
									key={option.item_id || index}
									className="rounded-xl w-full bg-gray-100 p-4 flex justify-between items-center gap-4"
								>
									<div className="flex-1 min-w-0">
										<h3 className="font-semibold truncate">{option.name}</h3>
										<span className="text-xs text-gray-500">Item</span>
									</div>
									<div className="flex items-center gap-2">
										<div className="relative">
											<span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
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
												className="w-24 rounded-lg border border-gray-300 bg-white py-2 pl-7 pr-2 text-sm focus:outline-none focus:ring-2 focus:ring-zirple-300 focus:border-transparent"
											/>
										</div>
										<Button
											onClick={() => handleDeleteOption(index, "item")}
											className="p-2 rounded-lg hover:bg-gray-200 text-gray-500 hover:text-red-500 transition-colors"
										>
											<X className="w-4 h-4" />
										</Button>
									</div>
								</div>
							))}

							{/* List Options (Components) */}
							{workingRule.components?.map((option, index) => (
								<div
									key={option.component_id || index}
									className="rounded-xl w-full bg-gray-100 p-4 flex justify-between items-center gap-4"
								>
									<div className="flex-1 min-w-0">
										<h3 className="font-semibold truncate">{option.name}</h3>
										<span className="text-xs text-gray-500">Component</span>
									</div>
									<div className="flex items-center gap-2">
										<div className="relative">
											<span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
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
												className="w-24 rounded-lg border border-gray-300 bg-white py-2 pl-7 pr-2 text-sm focus:outline-none focus:ring-2 focus:ring-zirple-300 focus:border-transparent"
											/>
										</div>
										<Button
											onClick={() => handleDeleteOption(index, "component")}
											className="p-2 rounded-lg hover:bg-gray-200 text-gray-500 hover:text-red-500 transition-colors"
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
