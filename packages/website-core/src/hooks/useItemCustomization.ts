import { useState, useEffect, useMemo } from "react";
import type {
	ItemVariant,
	OrderItem,
	OrderComponent,
	Rule,
	RuleComponent,
	RuleSelection,
	Selection,
	RuleItem,
} from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "../utils/priceUtils";

export interface UseItemCustomizationReturn {
	variant: ItemVariant | null; // Original variant with all rules and components
	workingItem: OrderItem | null; // Current working order item being customized
	setWorkingItem: React.Dispatch<React.SetStateAction<OrderItem | null>>;
	handleRuleSelection: (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem
	) => void;
	handleComponentSelection: (componentIndex: number, quantity: number) => void;
	areAllRulesValid: () => boolean;
	getRuleValidationMessage: (rule: Rule) => string | null;
	handleAddToCart: () => OrderItem | null;
	currentPrice: number;
}

export function useItemCustomization(
	variant: ItemVariant | null,
	isOpen: boolean,
	onAddToCart: (orderItem: OrderItem) => void
): UseItemCustomizationReturn {
	const [workingItem, setWorkingItem] = useState<OrderItem | null>(null);

	useEffect(() => {
		if (variant && isOpen) {
			const initialWorkingItem: OrderItem = {
				item_id: variant.item_id,
				name: variant.name,
				quantity: 1,
				price: variant.price,
				components: (variant.components || []).map((component) => ({
					...component,
					quantity_servings: component.servings_per_item ?? 1,
				})) as OrderComponent[],
				selections: [],
				comments: "",
			};
			setWorkingItem(initialWorkingItem);
		}
	}, [variant, isOpen]);

	const handleRuleSelection = (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem
	) => {
		if (!workingItem || !variant) return;

		const rule = (variant.rules || []).find(
			(candidate) => candidate.rule_id === ruleId
		);
		if (!rule) return;
		const maxSelection =
			typeof rule.max_selection === "number" && Number.isFinite(rule.max_selection)
				? rule.max_selection
				: Infinity;

		const currentSelections = workingItem.selections ?? [];
		const existingRuleSelection = currentSelections.find(
			(selection) => selection.rule_id === ruleId
		);

		let selectionEntry: Selection;

		if (component) {
			selectionEntry = {
				id: component.component_id,
				quantity: 1,
				type: "component",
				upcharge: component.upcharge_price || 0,
				name: component.name,
			};
		} else if (ruleItem) {
			selectionEntry = {
				id: ruleItem.item_id,
				quantity: 1,
				type: "item",
				upcharge: ruleItem.upcharge_price,
				name: ruleItem.name,
			};
		} else {
			return;
		}

		const isAlreadySelected = existingRuleSelection?.selections.some(
			(selection) =>
				component
					? selection.id === component.component_id &&
						selection.type === "component"
					: selection.id === ruleItem?.item_id && selection.type === "item"
		);

		if (isAlreadySelected) {
			const updatedSelections = currentSelections
				.map((ruleSelection) =>
					ruleSelection.rule_id === ruleId
						? {
								...ruleSelection,
								selections: ruleSelection.selections.filter((entry) =>
									component
										? !(
												entry.id === component.component_id &&
												entry.type === "component"
											)
										: !(entry.id === ruleItem?.item_id && entry.type === "item")
								),
							}
						: ruleSelection
				)
				.filter((ruleSelection) => ruleSelection.selections.length > 0);

			setWorkingItem({
				...workingItem,
				selections: updatedSelections,
			});
			return;
		}

		const currentCount =
			existingRuleSelection?.selections.reduce(
				(total, entry) => total + entry.quantity,
				0
			) ?? 0;

		if (currentCount >= maxSelection) {
			if (maxSelection === 1) {
				const replacementSelections = existingRuleSelection
					? currentSelections.map((ruleSelection) =>
							ruleSelection.rule_id === ruleId
								? { ...ruleSelection, selections: [selectionEntry] }
								: ruleSelection
						)
					: [
							...currentSelections,
							{ rule_id: ruleId, selections: [selectionEntry] },
						];

				setWorkingItem({
					...workingItem,
					selections: replacementSelections as RuleSelection[],
				});
			}
			return;
		}

		const appendedSelections = existingRuleSelection
			? currentSelections.map((ruleSelection) =>
					ruleSelection.rule_id === ruleId
						? {
								...ruleSelection,
								selections: [...ruleSelection.selections, selectionEntry],
							}
						: ruleSelection
				)
			: [
					...currentSelections,
					{ rule_id: ruleId, selections: [selectionEntry] },
				];

		setWorkingItem({
			...workingItem,
			selections: appendedSelections as RuleSelection[],
		});
	};

	const handleComponentSelection = (
		componentIndex: number,
		quantity: number
	) => {
		if (
			!workingItem?.components ||
			componentIndex < 0 ||
			componentIndex >= workingItem.components.length
		) {
			return;
		}
		const updatedComponents = workingItem.components.map((component, index) =>
			index === componentIndex
				? { ...component, quantity_servings: Math.max(0, quantity) }
				: component
		);
		setWorkingItem({ ...workingItem, components: updatedComponents });
	};

	const areAllRulesValid = (): boolean => {
		if (!workingItem || !variant) return false;
		return (variant.rules || []).every((rule) => {
			const ruleSelection = workingItem.selections?.find(
				(s) => s.rule_id === rule.rule_id
			);
			const totalQuantity =
				ruleSelection?.selections.reduce(
					(acc, selection) => acc + selection.quantity,
					0
				) || 0;
			return rule.min_selection === 0 || totalQuantity >= rule.min_selection;
		});
	};

	const getRuleValidationMessage = (rule: Rule): string | null => {
		if (!workingItem) return null;
		const ruleSelection = workingItem.selections?.find(
			(s) => s.rule_id === rule.rule_id
		);
		const totalQuantity =
			ruleSelection?.selections.reduce(
				(acc, selection) => acc + selection.quantity,
				0
			) || 0;
		const maxSelection =
			typeof rule.max_selection === "number" && Number.isFinite(rule.max_selection)
				? rule.max_selection
				: Infinity;

		if (totalQuantity < rule.min_selection) {
			return `Please select at least ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`;
		}
		if (totalQuantity > maxSelection) {
			return `Please select no more than ${maxSelection} option${maxSelection > 1 ? "s" : ""}`;
		}
		return null;
	};

	const handleAddToCart = (): OrderItem | null => {
		if (!workingItem || !areAllRulesValid()) return null;
		onAddToCart(workingItem);
		return workingItem;
	};

	const currentPrice = useMemo(() => {
		if (!workingItem) return 0;
		return calculateItemPrice(workingItem);
	}, [workingItem]);

	return {
		variant, // Return the original variant so developers can access rules, components, etc.
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleAddToCart,
		currentPrice,
	};
}
