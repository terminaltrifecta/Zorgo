import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useOrderStore } from "../store/useOrderStore";
import type { CartItemData, ComponentSelection, MenuItemData } from "../interfaces";

interface ItemModalProps {
  visible: boolean;
  onClose: () => void;
}

interface RuleState {
  ruleId: number;
  groupName: string;
  minSelection: number;
  maxSelection: number;
  selectedOptions: Map<number, ComponentSelection>; // component_id -> selection
}

interface RuleGroup {
  groupName: string;
  rules: RuleState[];
  allOptions: any[]; // Combined options from all rules in this group
}

export default function ItemModal({ visible, onClose }: ItemModalProps) {
  const { itemModal, items, updateItem, addItem, closeItemModal } = useOrderStore();
  
  const cartItemToEdit = itemModal?.mode === 'edit' && itemModal.editingItemId
    ? items.find(item => item.stagingOrderItemId === itemModal.editingItemId)
    : undefined;

  const [quantity, setQuantity] = useState(1);
  const [comments, setComments] = useState("");
  const [currentGroupIndex, setCurrentGroupIndex] = useState(0);
  const [ruleStates, setRuleStates] = useState<Map<number, RuleState>>(new Map());
  const [ruleGroups, setRuleGroups] = useState<RuleGroup[]>([]);
  const [totalPrice, setTotalPrice] = useState(0);

  const menuItem = itemModal?.menuItem;
  const mode = itemModal?.mode || "add";
  const rules = menuItem?.rules || [];

  // Initialize component state when modal opens
  useEffect(() => {
    if (!menuItem) return;
    
    // Reset state when modal opens
    setQuantity(cartItemToEdit?.quantity || 1);
    setComments(cartItemToEdit?.comments || "");
    setCurrentGroupIndex(0);
    
    // Initialize rule states
    const newRuleStates = new Map<number, RuleState>();
    const groupMap = new Map<string, RuleGroup>();

    rules.forEach((rule) => {
      const existingSelections = new Map<number, ComponentSelection>();
      
      // Load existing selections in edit mode
      if (mode === "edit" && cartItemToEdit) {
        rule.options.forEach((option) => {
          const existingComp = cartItemToEdit.components.find(
            (c) => c.component_id === option.component_id
          );
          if (existingComp) {
            existingSelections.set(option.component_id, existingComp);
          }
        });
      }

      const ruleState: RuleState = {
        ruleId: rule.rule_id,
        groupName: rule.group_name,
        minSelection: rule.min_selection,
        maxSelection: rule.max_selection,
        selectedOptions: existingSelections,
      };

      newRuleStates.set(rule.rule_id, ruleState);

      // Group rules by group_name
      if (!groupMap.has(rule.group_name)) {
        groupMap.set(rule.group_name, {
          groupName: rule.group_name,
          rules: [],
          allOptions: [],
        });
      }
      
      const group = groupMap.get(rule.group_name)!;
      group.rules.push(ruleState);
      group.allOptions.push(...rule.options);
    });

    setRuleStates(newRuleStates);
    setRuleGroups(Array.from(groupMap.values()));
  }, [menuItem, cartItemToEdit, mode]);

  // Calculate total price whenever selections change
  useEffect(() => {
    if (!menuItem) return;
    
    const basePriceInCents = Math.round((menuItem.variants[0]?.price || 0) * 100);
    let componentsPriceInCents = 0;
    
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) => {
        componentsPriceInCents += (selection.price || 0) * selection.quantity;
      });
    });
    
    const totalInDollars = ((basePriceInCents + componentsPriceInCents) / 100) * quantity;
    setTotalPrice(totalInDollars);
  }, [ruleStates, quantity, menuItem]);

  const handleSaveItem = (cartItem: CartItemData) => {
    if (itemModal?.mode === 'edit') {
      updateItem(cartItem);
    } else {
      addItem(cartItem);
    }
    closeItemModal();
    onClose();
  };

  const handleClose = () => {
    closeItemModal();
    onClose();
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
          price,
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
        newSelections.set(componentId, { ...selection, quantity: newQuantity });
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

  const isGroupValid = (group: RuleGroup): boolean => {
    return group.rules.every(ruleState => isRuleValid(ruleState));
  };

  const canProceedToNext = (): boolean => {
    if (currentGroupIndex >= ruleGroups.length) return true;
    const currentGroup = ruleGroups[currentGroupIndex];
    return currentGroup ? isGroupValid(currentGroup) : false;
  };

  const handleNext = () => {
    if (currentGroupIndex < ruleGroups.length - 1) {
      setCurrentGroupIndex((prev) => prev + 1);
    } else {
      buildCartItem();
    }
  };

  const handleBack = () => {
    if (currentGroupIndex > 0) {
      setCurrentGroupIndex((prev) => prev - 1);
    }
  };

  const buildCartItem = () => {
    if (!menuItem) return;

    // Validate all groups
    for (const group of ruleGroups) {
      if (!isGroupValid(group)) {
        Alert.alert(
          "Incomplete Selection",
          `Please complete your selection for ${group.groupName}.`
        );
        return;
      }
    }

    const allComponents: ComponentSelection[] = [];
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) =>
        allComponents.push(selection)
      );
    });

    const cartItem: CartItemData = {
      stagingOrderItemId:
        cartItemToEdit?.stagingOrderItemId || Date.now() + Math.random(),
      base_item_id: menuItem.base_item_id,
      item_id: menuItem.variants[0]?.item_id,
      item_name: menuItem.name,
      quantity: quantity,
      base_price: Math.round((menuItem.variants[0]?.price || 0) * 100),
      comments: comments.trim() || undefined,
      components: allComponents,
      image: menuItem.variants[0]?.image,
      category_id: menuItem.category_id,
    };

    handleSaveItem(cartItem);
  };

  // Don't render if no menu item
  if (!menuItem) return null;

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View className="w-screen h-screen bg-black/50 justify-center items-center">
        <View className="bg-white rounded-xl m-4 flex-1 max-h-[95%] w-[95%] max-w-4xl">
          {/* No Rules - Simple Add to Cart */}
          {rules.length === 0 && (
            <View className="flex-1 p-6">
              <Text className="text-2xl font-bold text-gray-800 mb-4">
                {menuItem.name}
              </Text>
              <Text className="text-xl text-purple-600 font-semibold mb-6">
                ${(menuItem.variants[0]?.price || 0).toFixed(2)}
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
                  onPress={handleClose}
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
          )}

          {/* With Rules - Step-by-step customization */}
          {rules.length > 0 && ruleGroups.length > 0 && (
            <View className="flex-1 flex-col">
              <View className="p-6 border-b border-gray-200">
                <Text className="text-2xl font-bold text-gray-800 mb-2">
                  {menuItem.name}
                </Text>
                <Text className="text-lg text-gray-600 mb-4">
                  Step {currentGroupIndex + 1} of {ruleGroups.length}:{" "}
                  {ruleGroups[currentGroupIndex]?.groupName}
                </Text>
                <View className="h-2 bg-gray-200 rounded-full">
                  <View
                    className="h-full bg-purple-600 rounded-full"
                    style={{
                      width: `${((currentGroupIndex + 1) / ruleGroups.length) * 100}%`,
                    }}
                  />
                </View>
              </View>

              <ScrollView className="flex-1 p-6">
                {ruleGroups[currentGroupIndex] && (
                  <View>
                    <Text className="text-lg font-semibold text-gray-700 mb-2">
                      {ruleGroups[currentGroupIndex].groupName}
                    </Text>
                    
                    <View className="mb-4">
                      {ruleGroups[currentGroupIndex].rules.map((rule, index) => {
                        const totalSelected = rule.selectedOptions.size;
                        const isRuleValid = totalSelected >= rule.minSelection && totalSelected <= rule.maxSelection;
                        
                        return (
                          <View key={rule.ruleId} className="mb-2">
                            <Text className="text-sm text-gray-600">
                              {index > 0 && ruleGroups[currentGroupIndex].rules.length > 1 ? `${rule.groupName} - Rule ${index + 1}: ` : ""}
                              Select{" "}
                              {rule.minSelection === rule.maxSelection
                                ? rule.minSelection
                                : `${rule.minSelection}-${rule.maxSelection}`}{" "}
                              option(s) {totalSelected > 0 && (
                                <Text className={`font-medium ${isRuleValid ? 'text-green-600' : 'text-red-600'}`}>
                                  ({totalSelected} selected)
                                </Text>
                              )}
                            </Text>
                          </View>
                        );
                      })}
                    </View>

                    <View className="space-y-3">
                      {ruleGroups[currentGroupIndex].allOptions.map((option) => {
                        const parentRule = ruleGroups[currentGroupIndex].rules.find(rule => 
                          rule.ruleId === option.rule_id
                        );
                        
                        if (!parentRule) return null;
                        
                        const isSelected = parentRule.selectedOptions.has(option.component_id);
                        const selection = parentRule.selectedOptions.get(option.component_id);
                        const upchargePrice = option.upcharge_price ?? option.component.price_per_serving ?? 0;

                        return (
                          <View
                            key={`${option.rule_id}-${option.option_id}`}
                            className={`p-4 rounded-lg border-2 ${isSelected ? "border-purple-600 bg-purple-50" : "border-gray-200 bg-white"}`}
                          >
                            <TouchableOpacity
                              className="flex-row justify-between items-center"
                              onPress={() =>
                                handleComponentToggle(
                                  option.rule_id,
                                  option.component_id,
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
                                          option.rule_id,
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
                                          option.rule_id,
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
                  </View>
                )}
              </ScrollView>

              <View className="p-6 border-t border-gray-200">
                <View className="flex-row gap-4">
                  <TouchableOpacity
                    className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
                    onPress={currentGroupIndex === 0 ? handleClose : handleBack}
                  >
                    <Text className="text-lg text-gray-700">
                      {currentGroupIndex === 0 ? "Cancel" : "Back"}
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
                      {currentGroupIndex === ruleGroups.length - 1
                        ? `${mode === "add" ? "Add to Cart" : "Update Item"} - $${totalPrice.toFixed(2)}`
                        : "Next"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}