import { useState, useEffect, useMemo } from "react";
import type { MenuItem, OrderItem, OrderComponent, Rule, RuleComponent, RuleSelection, Selection, RuleItem } from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "../utils/priceUtils";

export interface UseItemCustomizationReturn {
  item: MenuItem | null; // Original menu item with all rules and components
  workingItem: OrderItem | null; // Current working order item being customized
  setWorkingItem: React.Dispatch<React.SetStateAction<OrderItem | null>>;
  handleRuleSelection: (ruleId: number, component?: RuleComponent, ruleItem?: RuleItem) => void;
  handleComponentSelection: (componentIndex: number, quantity: number) => void;
  areAllRulesValid: () => boolean;
  getRuleValidationMessage: (rule: Rule) => string | null;
  handleAddToCart: () => OrderItem | null;
  currentPrice: number;
}

export function useItemCustomization(
  item: MenuItem | null,
  isOpen: boolean,
  onAddToCart: (orderItem: OrderItem) => void
): UseItemCustomizationReturn {
  const [workingItem, setWorkingItem] = useState<OrderItem | null>(null);

  useEffect(() => {
    if (item && isOpen) {
      const initialWorkingItem: OrderItem = {
        item_id: item.item_id,
        name: item.name,
        quantity: 1,
        price: item.price,
        components: item.components.map((component) => ({
          ...component,
          quantity_servings: component.servings_per_item,
        })) as OrderComponent[],
        selections: [],
        comments: "",
      };
      setWorkingItem(initialWorkingItem);
    }
  }, [item, isOpen]);

  const handleRuleSelection = (
    ruleId: number,
    component?: RuleComponent,
    ruleItem?: RuleItem
  ) => {
    if (!workingItem || !item) return;

    const rule = item.rules.find(
      (candidate) => candidate.rule_id === ruleId
    );
    if (!rule) return;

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

    if (currentCount >= rule.max_selection) {
      if (rule.max_selection === 1) {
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
    if (!workingItem || !item) return false;
    return item.rules.every((rule) => {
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

    if (totalQuantity < rule.min_selection) {
      return `Please select at least ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`;
    }
    if (totalQuantity > rule.max_selection) {
      return `Please select no more than ${rule.max_selection} option${rule.max_selection > 1 ? "s" : ""}`;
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
    item, // Return the original menu item so developers can access rules, components, etc.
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

