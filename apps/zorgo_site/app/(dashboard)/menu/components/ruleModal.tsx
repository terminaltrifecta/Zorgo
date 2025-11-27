"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Button, Input } from "@headlessui/react";
import { PlusIcon, Trash, X } from "lucide-react";
import type { Rule, RuleItem, RuleComponent } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";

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
	const setConfig = useModalStore((state) => state.setConfig);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const getWorkingData = useModalStore((state) => state.getWorkingData);
	const goBack = useModalStore((state) => state.goBack);

	const addRule = MenuStore((state) => state.addRule);
	const updateRule = MenuStore((state) => state.updateRule);
	const deleteRule = MenuStore((state) => state.deleteRule);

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

	// --------------------------
	// Derived Values
	// --------------------------
	const isModified = useMemo(() => {
		if (isNew) return true;
		return JSON.stringify(workingRule) !== JSON.stringify(rule);
	}, [workingRule, rule, isNew]);

	// --------------------------
	// Handlers
	// --------------------------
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

	const handleOpenSelectionModal = () => {
		useModalStore.getState().openModal({
			type: "SELECTION_MODAL",
			props: {
				onAdd: (
					selection: RuleItem | RuleComponent,
					type: "item" | "component"
				) => {
					if (type === "item") {
						setWorkingRule((prev) => ({
							...prev,
							items: [...(prev.items || []), selection as RuleItem],
						}));
					} else {
						setWorkingRule((prev) => ({
							...prev,
							components: [
								...(prev.components || []),
								selection as RuleComponent,
							],
						}));
					}
				},
				parentName: workingRule.group_name,
			},
		});
	};

	// --------------------------
	// Effects
	// --------------------------
	// Sync working data to store for persistence
	useEffect(() => {
		setWorkingData(workingRule);
	}, [workingRule, setWorkingData]);

	// Update modal config
	useEffect(() => {
		setConfig({
			title: "Customize Modification",
			description: "Customize the details of a modification.",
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
				<div className="flex justify-between items-center">
					<h2 className="font-bold text-xl">Options</h2>
					<Button
						onClick={handleOpenSelectionModal}
						className="flex justify-between gap-2 p-2 px-4 bg-zirple-300 rounded-xl hover:bg-zirple-400 transition-colors"
					>
						<div className="text-white font-semibold">Add Selection</div>
						<PlusIcon className="text-white w-5 h-5" />
					</Button>
				</div>

				{(!workingRule.items ||
					!workingRule.components ||
					(workingRule.items.length == 0 &&
						workingRule.components.length === 0)) && (
					<p className="text-gray-600">
						You do not have any modifications currently implemented. Use this to
						allow a customer to customize this item in unique ways!
					</p>
				)}

				{/* List Options (Items and Components) */}
				{workingRule.items && workingRule.components && (
					<div className="grid gap-2">
						{workingRule.items?.map((option, index) => (
							<div
								key={option.item_id || index}
								className="rounded-xl w-full bg-gray-200 p-4 flex justify-between items-center"
							>
								<div className="grid text-left">
									<h3 className="font-bold">{option.name}</h3>
									{option.upcharge_price > 0 && (
										<h4 className="text-gray-600">
											${(option.upcharge_price / 100).toFixed(2)} Upcharge
										</h4>
									)}
								</div>
								<Button
									onClick={() => handleDeleteOption(index, "item")}
									className="p-1 rounded-md hover:bg-gray-300 text-fontColor hover:text-red-500"
								>
									<X className="w-5 h-5" />
								</Button>
							</div>
						))}

						{/* List Options (Components) */}
						{workingRule.components?.map((option, index) => (
							<div
								key={option.component_id || index}
								className="rounded-xl w-full bg-gray-200 p-4 flex justify-between items-center"
							>
								<div className="grid text-left">
									<h3 className="font-bold">{option.name}</h3>
									{option.upcharge_price > 0 && (
										<h4 className="text-gray-600">
											${(option.upcharge_price / 100).toFixed(2)} Upcharge
										</h4>
									)}
								</div>
								<Button
									onClick={() => handleDeleteOption(index, "component")}
									className="p-1 rounded-md hover:bg-gray-300 text-red-500"
								>
									<X className="w-5 h-5" />
								</Button>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
