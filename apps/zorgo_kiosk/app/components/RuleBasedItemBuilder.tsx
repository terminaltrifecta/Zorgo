import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { hasCustomizationRules } from "../services/stagingMenuService";
import { CartItemData, ComponentSelection, MenuItemData } from "../interfaces";

interface RuleBasedItemBuilderProps {
  menuItem: MenuItemData;
  initialQuantity?: number;
  initialComments?: string;
  initialComponents?: ComponentSelection[];
  onItemBuilt: (cartItem: CartItemData) => void;
  onCancel: () => void;
}

interface RuleState {
  ruleId: number;
  groupName: string;
  minSelection: number;
  maxSelection: number;
  includedQuantity: number;
  selectedOptions: Map<number, ComponentSelection>; // component_id -> selection
}

export default function RuleBasedItemBuilder({
  menuItem,
  initialQuantity = 1,
  initialComments = "",
  initialComponents = [],
  onItemBuilt,
  onCancel,
}: RuleBasedItemBuilderProps) {
  const [quantity, setQuantity] = useState(initialQuantity);
  const [comments, setComments] = useState(initialComments);
  const [currentRuleIndex, setCurrentRuleIndex] = useState(0);
  const [ruleStates, setRuleStates] = useState<Map<number, RuleState>>(
    new Map()
  );
  const [totalPrice, setTotalPrice] = useState(0);

  // Check if this item has rules and get them
  const hasRules = hasCustomizationRules(menuItem);
  const rules = menuItem.rules || [];

  // Initialize rule states
  useEffect(() => {
    if (!rules.length) return;

    const newRuleStates = new Map<number, RuleState>();

    rules.forEach((rule) => {
      const existingSelections = new Map<number, ComponentSelection>();

      // Pre-populate with initial components if editing
      if (initialComponents.length > 0) {
        rule.options.forEach((option) => {
          const existingComponent = initialComponents.find(
            (comp) => comp.component_id === option.component_id
          );
          if (existingComponent) {
            existingSelections.set(option.component_id, existingComponent);
          }
        });
      }

      newRuleStates.set(rule.rule_id, {
        ruleId: rule.rule_id,
        groupName: rule.group_name,
        minSelection: rule.min_selection,
        maxSelection: rule.max_selection,
        includedQuantity: rule.included_quantity,
        selectedOptions: existingSelections,
      });
    });

    setRuleStates(newRuleStates);
  }, [rules, initialComponents]);

  // Calculate total price whenever selections change
  useEffect(() => {
    calculateTotalPrice();
  }, [ruleStates, quantity, menuItem]);

  const calculateTotalPrice = () => {
    // Use the first variant's price as the base price (in dollars)
    const basePrice = menuItem.variants[0]?.price || 0;
    let componentPriceInCents = 0;

    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) => {
        componentPriceInCents += (selection.price || 0) * selection.quantity;
      });
    });

    // Convert component price from cents to dollars, then calculate total in dollars
    const componentPriceInDollars = componentPriceInCents / 100;
    const totalInDollars = (basePrice + componentPriceInDollars) * quantity;
    setTotalPrice(totalInDollars);
  };

  const handleComponentToggle = (
    ruleId: number,
    componentId: number,
    componentName: string,
    price: number
  ) => {
    setRuleStates((prev) => {
      const newStates = new Map(prev);
      const ruleState = newStates.get(ruleId);

      if (!ruleState) return prev;

      const newSelections = new Map(ruleState.selectedOptions);

      if (newSelections.has(componentId)) {
        // Remove selection
        newSelections.delete(componentId);
      } else {
        // Check if we can add more selections
        if (newSelections.size >= ruleState.maxSelection) {
          Alert.alert(
            "Selection Limit Reached",
            `You can only select up to ${ruleState.maxSelection} ${ruleState.groupName.toLowerCase()}.`
          );
          return prev;
        }

        // Add selection
        newSelections.set(componentId, {
          component_id: componentId,
          component_name: componentName,
          quantity: 1,
          price: price, // Price in cents
        });
      }

      newStates.set(ruleId, {
        ...ruleState,
        selectedOptions: newSelections,
      });

      return newStates;
    });
  };

  const handleComponentQuantityChange = (
    ruleId: number,
    componentId: number,
    delta: number
  ) => {
    setRuleStates((prev) => {
      const newStates = new Map(prev);
      const ruleState = newStates.get(ruleId);

      if (!ruleState) return prev;

      const newSelections = new Map(ruleState.selectedOptions);
      const selection = newSelections.get(componentId);

      if (!selection) return prev;

      const newQuantity = Math.max(0, selection.quantity + delta);

      if (newQuantity === 0) {
        newSelections.delete(componentId);
      } else {
        newSelections.set(componentId, {
          ...selection,
          quantity: newQuantity,
        });
      }

      newStates.set(ruleId, {
        ...ruleState,
        selectedOptions: newSelections,
      });

      return newStates;
    });
  };

  const isRuleValid = (ruleState: RuleState): boolean => {
    const selectionCount = ruleState.selectedOptions.size;
    return (
      selectionCount >= ruleState.minSelection &&
      selectionCount <= ruleState.maxSelection
    );
  };

  const canProceedToNext = (): boolean => {
    if (currentRuleIndex >= rules.length) return true;

    const currentRule = rules[currentRuleIndex];
    const ruleState = ruleStates.get(currentRule.rule_id);

    return ruleState ? isRuleValid(ruleState) : false;
  };

  const handleNext = () => {
    if (currentRuleIndex < rules.length - 1) {
      setCurrentRuleIndex((prev) => prev + 1);
    } else {
      // All rules completed, build the cart item
      buildCartItem();
    }
  };

  const handleBack = () => {
    if (currentRuleIndex > 0) {
      setCurrentRuleIndex((prev) => prev - 1);
    }
  };

  const buildCartItem = () => {
    // Validate all rules
    for (const rule of rules) {
      const ruleState = ruleStates.get(rule.rule_id);
      if (!ruleState || !isRuleValid(ruleState)) {
        Alert.alert(
          "Incomplete Selection",
          `Please complete your selection for ${rule.group_name}.`
        );
        return;
      }
    }

    // Collect all selected components
    const allComponents: ComponentSelection[] = [];
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) => {
        allComponents.push(selection);
      });
    });

    // Build the cart item
    const cartItem: CartItemData = {
      base_item_id: menuItem.base_item_id,
      item_name: menuItem.name,
      quantity: quantity,
      base_price: Math.round((menuItem.variants[0]?.price || 0) * 100), // Convert dollars to cents for cart storage
      comments: comments.trim() || undefined,
      components: allComponents,
    };

    onItemBuilt(cartItem);
  };

  // Simple item without rules - just quantity and comments
  if (!hasRules || rules.length === 0) {
    const simpleCartItem: CartItemData = {
      base_item_id: menuItem.base_item_id,
      item_name: menuItem.name,
      quantity: quantity,
      base_price: Math.round((menuItem.variants[0]?.price || 0) * 100), // Convert dollars to cents for cart storage
      comments: comments.trim() || undefined,
      components: [],
    };

    return (
      <View className="flex-1 p-6">
        <Text className="text-2xl font-bold text-gray-800 mb-4">
          {menuItem.name}
        </Text>
        <Text className="text-xl text-purple-600 font-semibold mb-6">
          ${(menuItem.variants[0]?.price || 0).toFixed(2)}
        </Text>

        {/* Quantity selector */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-gray-700 mb-3">
            Quantity
          </Text>
          <View className="flex-row items-center gap-4">
            <TouchableOpacity
              className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
              onPress={() => setQuantity(Math.max(1, quantity - 1))}
            >
              <Text className="text-xl font-semibold text-purple-600">-</Text>
            </TouchableOpacity>
            <Text className="text-2xl font-bold text-gray-800 min-w-[48px] text-center">
              {quantity}
            </Text>
            <TouchableOpacity
              className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
              onPress={() => setQuantity(quantity + 1)}
            >
              <Text className="text-xl font-semibold text-purple-600">+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Action buttons */}
        <View className="flex-row gap-4 mt-6">
          <TouchableOpacity
            className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
            onPress={onCancel}
          >
            <Text className="text-lg text-gray-700">Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-purple-600 rounded-lg py-3 items-center"
            onPress={() => onItemBuilt(simpleCartItem)}
          >
            <Text className="text-lg font-semibold text-white">
              Add to Cart - $
              {((menuItem.variants[0]?.price || 0) * quantity).toFixed(2)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const currentRule = rules[currentRuleIndex];
  const currentRuleState = ruleStates.get(currentRule?.rule_id);

  if (!currentRule || !currentRuleState) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-xl text-red-600">
          Error loading customization options
        </Text>
        <TouchableOpacity
          className="mt-4 bg-gray-500 px-6 py-3 rounded-lg"
          onPress={onCancel}
        >
          <Text className="text-white font-semibold">Close</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1">
      {/* Header with progress */}
      <View className="p-6 border-b border-gray-200">
        <Text className="text-2xl font-bold text-gray-800 mb-2">
          {menuItem.name}
        </Text>
        <Text className="text-lg text-gray-600 mb-4">
          Step {currentRuleIndex + 1} of {rules.length}:{" "}
          {currentRule.group_name}
        </Text>

        {/* Progress bar */}
        <View className="h-2 bg-gray-200 rounded-full">
          <View
            className="h-full bg-purple-600 rounded-full"
            style={{
              width: `${((currentRuleIndex + 1) / rules.length) * 100}%`,
            }}
          />
        </View>
      </View>

      {/* Rule content */}
      <ScrollView className="flex-1 p-6">
        <Text className="text-lg font-semibold text-gray-700 mb-2">
          {currentRule.group_name}
        </Text>
        <Text className="text-gray-600 mb-4">
          Select{" "}
          {currentRuleState.minSelection === currentRuleState.maxSelection
            ? currentRuleState.minSelection
            : `${currentRuleState.minSelection}-${currentRuleState.maxSelection}`}{" "}
          option(s)
        </Text>

        <View className="space-y-3">
          {currentRule.options.map((option) => {
            const isSelected = currentRuleState.selectedOptions.has(
              option.component_id
            );
            const selection = currentRuleState.selectedOptions.get(
              option.component_id
            );

            return (
              <View
                key={option.option_id}
                className={`p-4 rounded-lg border-2 ${
                  isSelected
                    ? "border-purple-600 bg-purple-50"
                    : "border-gray-200 bg-white"
                }`}
              >
                <TouchableOpacity
                  className="flex-row justify-between items-center"
                  onPress={() =>
                    handleComponentToggle(
                      currentRule.rule_id,
                      option.component_id,
                      option.component.name,
                      option.upcharge_price ??
                        option.component.price_per_serving ??
                        0
                    )
                  }
                >
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-800">
                      {option.component.name}
                    </Text>
                    {option.upcharge_price && option.upcharge_price > 0 ? (
                      <Text className="text-purple-600 font-medium">
                        +${(option.upcharge_price / 100).toFixed(2)}
                      </Text>
                    ) : null}
                  </View>

                  <View className="flex-row items-center gap-3">
                    {isSelected && selection && (
                      <>
                        <TouchableOpacity
                          className="w-8 h-8 rounded-full border border-purple-200 bg-white justify-center items-center"
                          onPress={() =>
                            handleComponentQuantityChange(
                              currentRule.rule_id,
                              option.component_id,
                              -1
                            )
                          }
                        >
                          <Text className="text-purple-600 font-bold">-</Text>
                        </TouchableOpacity>
                        <Text className="text-lg font-bold text-purple-600 min-w-[24px] text-center">
                          {selection.quantity}
                        </Text>
                        <TouchableOpacity
                          className="w-8 h-8 rounded-full border border-purple-200 bg-white justify-center items-center"
                          onPress={() =>
                            handleComponentQuantityChange(
                              currentRule.rule_id,
                              option.component_id,
                              1
                            )
                          }
                        >
                          <Text className="text-purple-600 font-bold">+</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    <View
                      className={`w-6 h-6 rounded border-2 justify-center items-center ${
                        isSelected
                          ? "bg-purple-600 border-purple-600"
                          : "border-gray-300"
                      }`}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={16} color="white" />
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Navigation buttons */}
      <View className="p-6 border-t border-gray-200">
        <View className="flex-row gap-4">
          <TouchableOpacity
            className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
            onPress={currentRuleIndex === 0 ? onCancel : handleBack}
          >
            <Text className="text-lg text-gray-700">
              {currentRuleIndex === 0 ? "Cancel" : "Back"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className={`flex-1 rounded-lg py-3 items-center ${
              canProceedToNext() ? "bg-purple-600" : "bg-gray-300"
            }`}
            onPress={handleNext}
            disabled={!canProceedToNext()}
          >
            <Text
              className={`text-lg font-semibold ${
                canProceedToNext() ? "text-white" : "text-gray-500"
              }`}
            >
              {currentRuleIndex === rules.length - 1
                ? `Add to Cart - $${totalPrice.toFixed(2)}`
                : "Next"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
