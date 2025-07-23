import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MenuItem, OrderItem, OrderComponent } from "@zorgo/shared";

interface RuleBasedItemBuilderProps {
  menuItem: MenuItem;
  mode: "add" | "edit";
  existingCartItem?: OrderItem;
  onItemBuilt: (cartItem: OrderItem) => void;
  onCancel: () => void;
}

interface RuleState {
  ruleId: number;
  groupName: string;
  minSelection: number;
  maxSelection: number;
  selectedOptions: Map<number, OrderComponent>; // component_id -> selection
}

export default function RuleBasedItemBuilder({
  menuItem,
  mode,
  existingCartItem,
  onItemBuilt,
  onCancel,
}: RuleBasedItemBuilderProps) {
  const [quantity, setQuantity] = useState(existingCartItem?.quantity || 1);
  const [comments, setComments] = useState(existingCartItem?.comments || "");
  const [currentRuleIndex, setCurrentRuleIndex] = useState(0);
  const [ruleStates, setRuleStates] = useState<Map<number, RuleState>>(
    new Map()
  );
  const [totalPrice, setTotalPrice] = useState(0);

  const rules = menuItem.rules || [];

  // Initialize rule states from existing item or defaults
  useEffect(() => {
    const newRuleStates = new Map<number, RuleState>();
    rules.forEach((rule) => {
      const existingSelections = new Map<number, OrderComponent>();
      if (mode === "edit" && existingCartItem) {
        rule.options.forEach((option) => {
          const existingComp = existingCartItem.components.find(
            (c) => c.component_id === option.component.component_id
          );
          if (existingComp) {
            existingSelections.set(option.component.component_id, existingComp);
          }
        });
      }
      newRuleStates.set(rule.rule_id, {
        ruleId: rule.rule_id,
        groupName: rule.group_name,
        minSelection: rule.min_selection,
        maxSelection: rule.max_selection,
        selectedOptions: existingSelections,
      });
    });
    setRuleStates(newRuleStates);
  }, [menuItem, existingCartItem, mode]);

  // Calculate total price whenever selections change
  useEffect(() => {
    // Use the first variant's price or fallback to 0
    const basePriceInCents = menuItem.variants && menuItem.variants.length > 0 
      ? Math.round(menuItem.variants[0].price * 100)
      : 0;
    let componentsPriceInCents = 0;
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) => {
        componentsPriceInCents += selection.total_price || 0;
      });
    });
    const totalInDollars =
      ((basePriceInCents + componentsPriceInCents) / 100) * quantity;
    setTotalPrice(totalInDollars);
  }, [ruleStates, quantity, menuItem]);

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
        newSelections.delete(componentId);
      } else {
        if (newSelections.size >= ruleState.maxSelection) {
          Alert.alert(
            "Selection Limit Reached",
            `You can only select up to ${ruleState.maxSelection} options.`
          );
          return prev;
        }
        newSelections.set(componentId, {
          component_id: componentId,
          component_name: componentName,
          quantity: 1,
          total_price: price,
        });
      }
      newStates.set(ruleId, { ...ruleState, selectedOptions: newSelections });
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
          total_price: (selection.total_price / selection.quantity) * newQuantity,
        });
      }
      newStates.set(ruleId, { ...ruleState, selectedOptions: newSelections });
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
      buildCartItem();
    }
  };

  const handleBack = () => {
    if (currentRuleIndex > 0) {
      setCurrentRuleIndex((prev) => prev - 1);
    }
  };

  const buildCartItem = () => {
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

    const allComponents: OrderComponent[] = [];
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) =>
        allComponents.push(selection)
      );
    });

    const cartItem: OrderItem = {
      stagingOrderItemId:
        existingCartItem?.stagingOrderItemId || Date.now() + Math.random(),
      base_item_id: menuItem.base_item_id,
      // item_id removed - not part of OrderItem interface
      item_name: menuItem.name,
      quantity: quantity,
      base_price: menuItem.variants && menuItem.variants.length > 0 
        ? Math.round(menuItem.variants[0].price * 100)
        : 0,
      comments: comments.trim() || undefined,
      components: allComponents,
      // image removed - not part of OrderItem interface
      category_id: menuItem.category_id,
    };

    onItemBuilt(cartItem);
  };

  // If no rules, show a simplified view
  if (rules.length === 0) {
    return (
      <View className="flex-1 p-6">
        <Text className="text-2xl font-bold text-gray-800 mb-4">
          {menuItem.name}
        </Text>
        <Text className="text-xl text-purple-600 font-semibold mb-6">
          ${(menuItem.variants && menuItem.variants.length > 0 ? menuItem.variants[0].price : 0).toFixed(2)}
        </Text>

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

        <View className="mb-6">
          <Text className="text-lg font-semibold text-gray-700 mb-3">
            Special Instructions
          </Text>
          <TextInput
            className="border border-gray-300 rounded-lg p-3 text-base min-h-[80px] bg-white"
            value={comments}
            onChangeText={setComments}
            placeholder="Any special requests..."
            multiline
          />
        </View>

        <View className="flex-row gap-4 mt-auto pt-4 border-t border-gray-200">
          <TouchableOpacity
            className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
            onPress={onCancel}
          >
            <Text className="text-lg text-gray-700">Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-purple-600 rounded-lg py-3 items-center"
            onPress={buildCartItem}
          >
            <Text className="text-lg font-semibold text-white">
              {mode === "add" ? "Add to Cart" : "Update Item"} - $
              {totalPrice.toFixed(2)}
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
      <View>
        <Text>Error loading rules.</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 flex-col">
      <View className="p-6 border-b border-gray-200">
        <Text className="text-2xl font-bold text-gray-800 mb-2">
          {menuItem.name}
        </Text>
        <Text className="text-lg text-gray-600 mb-4">
          Step {currentRuleIndex + 1} of {rules.length}:{" "}
          {currentRule.group_name}
        </Text>
        <View className="h-2 bg-gray-200 rounded-full">
          <View
            className="h-full bg-purple-600 rounded-full"
            style={{
              width: `${((currentRuleIndex + 1) / rules.length) * 100}%`,
            }}
          />
        </View>
      </View>

      <ScrollView className="flex-1 p-6">
        <Text className="text-lg font-semibold text-gray-700 mb-2">
          {currentRule.group_name}
        </Text>
        <Text className="text-gray-600 mb-4">
          Select{" "}
          {currentRuleState.minSelection === currentRuleState.maxSelection
            ? currentRuleState.minSelection
            : `${currentRuleState.minSelection}-${currentRuleState.maxSelection}`}{" "}
          option(s).
        </Text>

        <View className="space-y-3">
          {currentRule.options.map((option) => {
            const isSelected = currentRuleState.selectedOptions.has(
              option.component.component_id
            );
            const selection = currentRuleState.selectedOptions.get(
              option.component.component_id
            );
            const upchargePrice =
              option.upcharge_price ?? option.component.price_per_serving ?? 0;

            return (
              <View
                key={option.option_id}
                className={`p-4 rounded-lg border-2 ${isSelected ? "border-purple-600 bg-purple-50" : "border-gray-200 bg-white"}`}
              >
                <TouchableOpacity
                  className="flex-row justify-between items-center"
                  onPress={() =>
                    handleComponentToggle(
                      currentRule.rule_id,
                      option.component.component_id,
                      option.component.name,
                      upchargePrice
                    )
                  }
                >
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-800">
                      {option.component.name}
                    </Text>
                    {upchargePrice > 0 && (
                      <Text className="text-purple-600 font-medium">
                        +${(upchargePrice / 100).toFixed(2)}
                      </Text>
                    )}
                  </View>

                  <View className="flex-row items-center gap-3">
                    {isSelected && selection && (
                      <>
                        <TouchableOpacity
                          className="w-8 h-8 rounded-full border border-purple-200 bg-white justify-center items-center"
                          onPress={() =>
                            handleComponentQuantityChange(
                              currentRule.rule_id,
                              option.component.component_id,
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
                              option.component.component_id,
                              1
                            )
                          }
                        >
                          <Text className="text-purple-600 font-bold">+</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    <View
                      className={`w-6 h-6 rounded border-2 justify-center items-center ${isSelected ? "bg-purple-600 border-purple-600" : "border-gray-300"}`}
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
            className={`flex-1 rounded-lg py-3 items-center ${canProceedToNext() ? "bg-purple-600" : "bg-gray-300"}`}
            onPress={handleNext}
            disabled={!canProceedToNext()}
          >
            <Text
              className={`text-lg font-semibold ${canProceedToNext() ? "text-white" : "text-gray-500"}`}
            >
              {currentRuleIndex === rules.length - 1
                ? `${mode === "add" ? "Add to Cart" : "Update Item"} - $${totalPrice.toFixed(2)}`
                : "Next"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
