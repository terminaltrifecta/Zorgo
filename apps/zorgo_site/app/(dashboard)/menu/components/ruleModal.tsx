"use client";

import { useMemo, useEffect, useState, useCallback } from "react";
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

type UpchargeDraftKey = `i:${number}` | `c:${number}`;

function itemUpchargeKey(itemId: number): UpchargeDraftKey {
	return `i:${itemId}`;
}

function componentUpchargeKey(componentId: number): UpchargeDraftKey {
	return `c:${componentId}`;
}

function parseDollarToCents(raw: string): number {
	const n = parseFloat(raw.trim());
	if (!Number.isFinite(n)) return 0;
	return Math.round(n * 100);
}

function mergeUpchargeDraftsIntoRule(
	rule: Rule,
	drafts: Partial<Record<UpchargeDraftKey, string>>
): Rule {
	const items = (rule.items || []).map((it) => {
		const k = itemUpchargeKey(it.item_id);
		const raw = drafts[k];
		if (raw === undefined) return it;
		return { ...it, upcharge_price: parseDollarToCents(raw) };
	});
	const components = (rule.components || []).map((c) => {
		const k = componentUpchargeKey(c.component_id);
		const raw = drafts[k];
		if (raw === undefined) return c;
		return { ...c, upcharge_price: parseDollarToCents(raw) };
	});
	return { ...rule, items, components };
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

	// Dollar inputs: keep raw strings locally while typing; commit cents on blur.
	// Avoids controlled inputs that re-format on every keystroke (unfocus / broken decimals).
	const [upchargeDrafts, setUpchargeDrafts] = useState<
		Partial<Record<UpchargeDraftKey, string>>
	>({});

	const isNew = !rule;

	// Initialize workingData once if empty
	useEffect(() => {
		if (!workingRule) {
			const fresh = rule ?? createDefaultRule(parentId, modificationType);
			setWorkingData(fresh);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- Intentional one-time initialization
	}, []);

	// Seed drafts for new rows; drop removed rows. Never overwrite a key the user is editing.
	useEffect(() => {
		if (!workingRule) return;
		setUpchargeDrafts((prev) => {
			const next: Partial<Record<UpchargeDraftKey, string>> = { ...prev };
			const allowed = new Set<UpchargeDraftKey>();

			workingRule.items?.forEach((opt) => {
				const k = itemUpchargeKey(opt.item_id);
				allowed.add(k);
				if (next[k] === undefined) {
					next[k] =
						opt.upcharge_price > 0
							? (opt.upcharge_price / 100).toFixed(2)
							: "";
				}
			});
			workingRule.components?.forEach((opt) => {
				const k = componentUpchargeKey(opt.component_id);
				allowed.add(k);
				if (next[k] === undefined) {
					next[k] =
						opt.upcharge_price > 0
							? (opt.upcharge_price / 100).toFixed(2)
							: "";
				}
			});

			for (const k of Object.keys(next) as UpchargeDraftKey[]) {
				if (!allowed.has(k)) delete next[k];
			}
			return next;
		});
	}, [workingRule]);

	// Derived values - must be before the guard to maintain hook order
	const isModified = useMemo(() => {
		if (!workingRule) return false;
		if (isNew) return true;
		const merged = mergeUpchargeDraftsIntoRule(workingRule, upchargeDrafts);
		return JSON.stringify(merged) !== JSON.stringify(rule);
	}, [workingRule, rule, isNew, upchargeDrafts]);

	const handleSave = async () => {
		const toSave = mergeUpchargeDraftsIntoRule(workingRule!, upchargeDrafts);
		if (isNew) {
			await MenuManagementStore.getState().createRule(toSave);
		} else {
			await MenuManagementStore.getState().updateRule(toSave);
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

	const commitItemUpcharge = useCallback(
		(itemId: number, raw: string) => {
			const cents = parseDollarToCents(raw);
			const newItems = [...(workingRule!.items || [])] as RuleItem[];
			const idx = newItems.findIndex((it) => it.item_id === itemId);
			if (idx < 0) return;
			const currentItem = newItems[idx]!;
			newItems[idx] = {
				item_id: currentItem.item_id,
				name: currentItem.name,
				quantity: currentItem.quantity,
				upcharge_price: cents,
			};
			setWorkingData({ ...workingRule!, items: newItems });
			const k = itemUpchargeKey(itemId);
			setUpchargeDrafts((d) => ({
				...d,
				[k]: cents > 0 ? (cents / 100).toFixed(2) : "",
			}));
		},
		[setWorkingData, workingRule]
	);

	const commitComponentUpcharge = useCallback(
		(componentId: number, raw: string) => {
			const cents = parseDollarToCents(raw);
			const newComponents = [
				...(workingRule!.components || []),
			] as RuleComponent[];
			const idx = newComponents.findIndex(
				(c) => c.component_id === componentId
			);
			if (idx < 0) return;
			const currentComponent = newComponents[idx]!;
			newComponents[idx] = {
				component_id: currentComponent.component_id,
				name: currentComponent.name,
				quantity: currentComponent.quantity,
				upcharge_price: cents,
			};
			setWorkingData({ ...workingRule!, components: newComponents });
			const k = componentUpchargeKey(componentId);
			setUpchargeDrafts((d) => ({
				...d,
				[k]: cents > 0 ? (cents / 100).toFixed(2) : "",
			}));
		},
		[setWorkingData, workingRule]
	);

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
												type="text"
												inputMode="decimal"
												placeholder="0.00"
												autoComplete="off"
												value={
													upchargeDrafts[itemUpchargeKey(option.item_id)] ?? ""
												}
												onChange={(e) =>
													setUpchargeDrafts((d) => ({
														...d,
														[itemUpchargeKey(option.item_id)]: e.target.value,
													}))
												}
												onBlur={(e) =>
													commitItemUpcharge(option.item_id, e.target.value)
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
												type="text"
												inputMode="decimal"
												placeholder="0.00"
												autoComplete="off"
												value={
													upchargeDrafts[
														componentUpchargeKey(option.component_id)
													] ?? ""
												}
												onChange={(e) =>
													setUpchargeDrafts((d) => ({
														...d,
														[componentUpchargeKey(option.component_id)]:
															e.target.value,
													}))
												}
												onBlur={(e) =>
													commitComponentUpcharge(
														option.component_id,
														e.target.value
													)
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
