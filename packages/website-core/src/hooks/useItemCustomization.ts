"use client";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import type {
	ItemVariant,
	MenuItem,
	OrderItem,
	OrderComponent,
	Rule,
	RuleComponent,
	RuleSelection,
	Selection,
	RuleItem,
} from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { useModalStore } from "@zorgo/universal/store";
import { useCart } from "./useCart";

export interface UseItemCustomizationOptions {
	menuItem?: MenuItem | null;
	item?: OrderItem;
	variant?: ItemVariant | null;
	cartIndex?: number;
	urlResolver?: (menuItem: MenuItem) => string;
	/** Override the default cart submit behavior (addItem/updateItem). */
	onSubmit?: (orderItem: OrderItem) => void;
}

export interface UseItemCustomizationReturn {
	variant: ItemVariant | null;
	workingItem: OrderItem | null;
	setWorkingItem: React.Dispatch<React.SetStateAction<OrderItem | null>>;
	handleRuleSelection: (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem,
	) => void;
	handleComponentSelection: (componentIndex: number, quantity: number) => void;
	areAllRulesValid: () => boolean;
	getRuleValidationMessage: (rule: Rule) => string | null;
	handleSubmit: () => OrderItem | null;
	currentPrice: number;
	discountedCurrentPrice?: number;
	isEditMode: boolean;
	navigateToCustomization: (
		menuItem: MenuItem,
		item?: OrderItem,
		cartIndex?: number,
	) => void;
}

function createBlankOrderItem(
	variant: ItemVariant,
	menuItem: MenuItem,
): OrderItem {
	return {
		item_id: variant.item_id,
		base_item_id: menuItem.base_item_id,
		category_id: menuItem.category_id,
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
}

export function useItemCustomization(
	options?: UseItemCustomizationOptions,
): UseItemCustomizationReturn {
	const variant = options?.variant ?? null;
	const item = options?.item;
	const cartIndex = options?.cartIndex;
	const urlResolver = options?.urlResolver;
	const onSubmitOverride = options?.onSubmit;
	const isEditMode = cartIndex != null;

	const router = useRouter();
	const { addItem, updateItem } = useCart();

	const initialConsumed = useRef(false);
	const [workingItem, setWorkingItem] = useState<OrderItem | null>(null);

	useEffect(() => {
		if (!variant) return;
		const menuItem = options?.menuItem;
		if (!menuItem) {
			if (process.env.NODE_ENV !== "production") {
				console.warn(
					"[useItemCustomization] menuItem is required to construct an OrderItem. " +
						"Skipping initialization.",
				);
			}
			return;
		}

		if (!initialConsumed.current && item && item.item_id === variant.item_id) {
			setWorkingItem(item);
			initialConsumed.current = true;
		} else if (
			!initialConsumed.current ||
			workingItem?.item_id !== variant.item_id
		) {
			setWorkingItem(createBlankOrderItem(variant, menuItem));
			initialConsumed.current = true;
		}
	}, [variant, item, options?.menuItem]);

	const handleRuleSelection = (
		ruleId: number,
		component?: RuleComponent,
		ruleItem?: RuleItem,
	) => {
		if (!workingItem || !variant) return;

		const rule = (variant.rules || []).find(
			(candidate) => candidate.rule_id === ruleId,
		);
		if (!rule) return;
		const maxSelection =
			typeof rule.max_selection === "number" &&
			Number.isFinite(rule.max_selection)
				? rule.max_selection
				: Infinity;

		const currentSelections = workingItem.selections ?? [];
		const existingRuleSelection = currentSelections.find(
			(selection) => selection.rule_id === ruleId,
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
					: selection.id === ruleItem?.item_id && selection.type === "item",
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
										: !(
												entry.id === ruleItem?.item_id && entry.type === "item"
											),
								),
							}
						: ruleSelection,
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
				0,
			) ?? 0;

		if (currentCount >= maxSelection) {
			if (maxSelection === 1) {
				const replacementSelections = existingRuleSelection
					? currentSelections.map((ruleSelection) =>
							ruleSelection.rule_id === ruleId
								? { ...ruleSelection, selections: [selectionEntry] }
								: ruleSelection,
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
						: ruleSelection,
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
		quantity: number,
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
				: component,
		);
		setWorkingItem({ ...workingItem, components: updatedComponents });
	};

	const areAllRulesValid = (): boolean => {
		if (!workingItem || !variant) return false;
		return (variant.rules || []).every((rule) => {
			const ruleSelection = workingItem.selections?.find(
				(s) => s.rule_id === rule.rule_id,
			);
			const totalQuantity =
				ruleSelection?.selections.reduce(
					(acc, selection) => acc + selection.quantity,
					0,
				) || 0;
			return rule.min_selection === 0 || totalQuantity >= rule.min_selection;
		});
	};

	const getRuleValidationMessage = (rule: Rule): string | null => {
		if (!workingItem) return null;
		const ruleSelection = workingItem.selections?.find(
			(s) => s.rule_id === rule.rule_id,
		);
		const totalQuantity =
			ruleSelection?.selections.reduce(
				(acc, selection) => acc + selection.quantity,
				0,
			) || 0;
		const maxSelection =
			typeof rule.max_selection === "number" &&
			Number.isFinite(rule.max_selection)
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

	const handleSubmit = (): OrderItem | null => {
		if (!workingItem || !areAllRulesValid()) return null;

		if (onSubmitOverride) {
			onSubmitOverride(workingItem);
		} else if (isEditMode) {
			updateItem(workingItem, cartIndex!);
		} else {
			addItem(workingItem);
		}

		return workingItem;
	};

	const currentPrice = useMemo(() => {
		if (!workingItem) return 0;
		return calculateItemPrice(workingItem);
	}, [workingItem]);

	const discountedCurrentPrice = useMemo(() => {
		if (!workingItem || !variant?.display_price || variant.display_price >= variant.price) return undefined;
		const selectionsTotal = workingItem.selections?.reduce((ruleSum, ruleSelection) =>
			ruleSum + ruleSelection.selections.reduce((selSum, sel) => selSum + sel.upcharge, 0), 0) ?? 0;
		return (variant.display_price + selectionsTotal) * workingItem.quantity;
	}, [workingItem, variant]);

	const navigateToCustomization = useCallback(
		(navMenuItem: MenuItem, navItem?: OrderItem, navCartIndex?: number) => {
			useModalStore.getState().openModal({
				type: "ITEM_CUSTOMIZATION",
				props: {
					baseItemId: navMenuItem.base_item_id,
					...(navItem && { existingItem: navItem }),
					...(navCartIndex != null && { editIndex: navCartIndex }),
				},
			});
			const url =
				urlResolver?.(navMenuItem) ?? `/menu/${navMenuItem.base_item_id}`;
			router.push(url);
		},
		[router, urlResolver],
	);

	return {
		variant,
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleSubmit,
		currentPrice,
		discountedCurrentPrice,
		isEditMode,
		navigateToCustomization,
	};
}
