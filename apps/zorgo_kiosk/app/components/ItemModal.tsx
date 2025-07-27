import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  TextInput,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useOrderStore } from "../store/useOrderStore";
import { useAppStore } from "../store/useAppStore";
import { formatImageUrl } from "../lib/utils/formatters";
import type {
  BaseMenuItem,
  ItemVariant,
  OrderItem,
  Rule,
  RuleComponent,
} from "../interfaces";

interface ItemModalProps {
  visible: boolean;
  onClose: () => void;
  menuItem?: BaseMenuItem;
  mode?: "add" | "edit";
  existingItem?: OrderItem;
  onUpdateItem?: (item: OrderItem) => void;
}

type ComponentSelection = {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number;
};

export default function ItemModal({
  visible,
  onClose,
  menuItem,
  mode = "add",
  existingItem,
  onUpdateItem,
}: ItemModalProps) {
  const { addItem } = useOrderStore();
  const { rules: allRules, categories } = useAppStore();

  const [quantity, setQuantity] = useState(1);
  const [comments, setComments] = useState("");
  const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
    null
  );
  const [ruleSelections, setRuleSelections] = useState<
    Record<number, ComponentSelection[]>
  >({});

  const variants = menuItem?.items || [];
  const hasMultipleVariants = variants.length > 1;

  const rules = useMemo(() => {
    if (!menuItem) return [];
    return allRules.filter((rule) => rule.category_id === menuItem.category_id);
  }, [menuItem, allRules]);

  // Customer-first pricing algorithm - finds the minimum total regardless of selection order
  const optimizePricing = (
    selections: Record<number, ComponentSelection[]>,
    rules: Rule[]
  ): number => {
    let totalComponentsPrice = 0; 

    Object.entries(selections).forEach(([ruleIdStr, ruleSelections]) => {
      const ruleId = parseInt(ruleIdStr);
      const rule = rules.find(r => r.rule_id === ruleId);
      if (!rule) return;

      // Sort selections by upcharge price (ascending) to apply customer-first pricing
      const sortedSelections = [...ruleSelections].sort((a, b) => a.price - b.price);
      
      let includedUsed = 0;
      
      sortedSelections.forEach(selection => {
        const remainingIncluded = Math.max(0, rule.included_quantity - includedUsed);
        const quantityAtUpcharge = Math.min(selection.quantity, remainingIncluded);
        const quantityAtFullPrice = selection.quantity - quantityAtUpcharge;
        
        // Apply upcharge price for included quantity
        totalComponentsPrice += (quantityAtUpcharge * selection.price) / 100;
        
        // Apply full component price for excess quantity
        if (quantityAtFullPrice > 0) {
          // Get the full price from the rule component
          const component = rule.components?.find(c => c.component_id === selection.component_id);
          const fullPrice = component?.upcharge_price || selection.price; // Fallback to upcharge if no separate price
          totalComponentsPrice += (quantityAtFullPrice * fullPrice) / 100;
        }
        
        includedUsed += quantityAtUpcharge;
      });
    });

    return totalComponentsPrice;
  };

  const totalPrice = useMemo(() => {
    if (!selectedVariant) return 0;

    const basePrice = selectedVariant.price / 100;
    const optimizedComponentsPrice = optimizePricing(ruleSelections, rules);
    
    return (basePrice + optimizedComponentsPrice) * quantity;
  }, [selectedVariant, ruleSelections, quantity, rules]);

  // Validation function for min/max selection requirements
  const validateSelections = (): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    rules.forEach(rule => {
      const selections = ruleSelections[rule.rule_id] || [];
      const totalSelected = selections.reduce((sum, sel) => sum + sel.quantity, 0);
      
      if (totalSelected < rule.min_selection) {
        errors.push(`${rule.group_name}: Select at least ${rule.min_selection} item${rule.min_selection > 1 ? 's' : ''}`);
      }
      
      if (totalSelected > rule.max_selection) {
        errors.push(`${rule.group_name}: Maximum ${rule.max_selection} selection${rule.max_selection > 1 ? 's' : ''} allowed`);
      }
    });
    
    return {
      isValid: errors.length === 0,
      errors
    };
  };

  const validation = useMemo(() => validateSelections(), [ruleSelections, rules]);

  // Initialize state when modal opens
  useEffect(() => {
    if (!menuItem || !visible) return;

    if (mode === "edit" && existingItem) {
      // Load existing item data
      const variant = variants.find((v) => v.item_id === existingItem.item_id);
      setSelectedVariant(variant || null);
      setQuantity(existingItem.quantity);
      setComments(existingItem.notes || "");

      // Load existing component selections
      const selections: Record<number, ComponentSelection[]> = {};
      existingItem.components?.forEach((comp) => {
        if (comp.ruleId) {
          if (!selections[comp.ruleId]) selections[comp.ruleId] = [];
          selections[comp.ruleId].push({
            component_id: comp.component_id,
            component_name: comp.name || "",
            quantity: comp.servings_per_item,
            price: comp.price_per_serving,
          });
        }
      });
      setRuleSelections(selections);
    } else {
      // Reset for new item
      setQuantity(1);
      setComments("");
      setRuleSelections({});
      setSelectedVariant(hasMultipleVariants ? null : variants[0]);
    }
  }, [menuItem, visible, mode, existingItem, variants, hasMultipleVariants]);

  const toggleComponent = (
    ruleId: number,
    rule: Rule,
    component: RuleComponent
  ) => {
    setRuleSelections((prev) => {
      const current = prev[ruleId] || [];
      const exists = current.find(
        (s) => s.component_id === component.component_id
      );

      if (exists) {
        // Check if removing would violate min_selection
        const currentTotal = current.reduce((sum, sel) => sum + sel.quantity, 0);
        const newTotal = currentTotal - exists.quantity;
        
        if (newTotal < rule.min_selection) {
          Alert.alert(
            "Minimum Required",
            `You must select at least ${rule.min_selection} item${rule.min_selection > 1 ? 's' : ''} for ${rule.group_name}`
          );
          return prev;
        }

        // Remove component
        return {
          ...prev,
          [ruleId]: current.filter(
            (s) => s.component_id !== component.component_id
          ),
        };
      }

      // Check max selection limit (count total quantities, not just components)
      const currentTotal = current.reduce((sum, sel) => sum + sel.quantity, 0);
      if (currentTotal >= rule.max_selection) {
        Alert.alert(
          "Selection Limit",
          `Maximum ${rule.max_selection} selection${rule.max_selection > 1 ? 's' : ''} for ${rule.group_name}`
        );
        return prev;
      }

      // Add component
      return {
        ...prev,
        [ruleId]: [
          ...current,
          {
            component_id: component.component_id,
            component_name: component.name,
            quantity: 1,
            price: component.upcharge_price || 0,
          },
        ],
      };
    });
  };

  const updateComponentQuantity = (
    ruleId: number,
    componentId: number,
    delta: number
  ) => {
    setRuleSelections((prev) => {
      const rule = rules.find(r => r.rule_id === ruleId);
      if (!rule) return prev;

      const current = prev[ruleId] || [];
      const currentTotal = current.reduce((sum, sel) => sum + sel.quantity, 0);
      
      // Check if the change would violate min/max limits
      if (delta > 0 && currentTotal >= rule.max_selection) {
        Alert.alert(
          "Selection Limit",
          `Maximum ${rule.max_selection} selection${rule.max_selection > 1 ? 's' : ''} for ${rule.group_name}`
        );
        return prev;
      }
      
      const newSelections = current
        .map((sel) => {
          if (sel.component_id === componentId) {
            const newQuantity = Math.max(0, sel.quantity + delta);
            return { ...sel, quantity: newQuantity };
          }
          return sel;
        })
        .filter((sel) => sel.quantity > 0);
      
      // Check if removing would violate min_selection
      if (delta < 0) {
        const newTotal = newSelections.reduce((sum, sel) => sum + sel.quantity, 0);
        if (newTotal < rule.min_selection) {
          Alert.alert(
            "Minimum Required",
            `You must select at least ${rule.min_selection} item${rule.min_selection > 1 ? 's' : ''} for ${rule.group_name}`
          );
          return prev;
        }
      }

      return {
        ...prev,
        [ruleId]: newSelections,
      };
    });
  };

  const handleSave = () => {
    if (!menuItem || !selectedVariant) return;

    // Validate selections before saving
    const validationResult = validateSelections();
    if (!validationResult.isValid) {
      Alert.alert(
        "Selection Required",
        validationResult.errors.join('\n'),
        [{ text: "OK" }]
      );
      return;
    }

    const components = Object.entries(ruleSelections).flatMap(
      ([ruleId, selections]) =>
        selections.map((sel) => ({
          component_id: sel.component_id,
          name: sel.component_name,
          price_per_serving: sel.price,
          servings_per_item: sel.quantity,
          is_base: false,
          component_type: 0,
          serving_weight: 0,
          ruleId: parseInt(ruleId),
        }))
    );

    // Calculate optimized subtotal using our pricing algorithm
    const calculatedSubtotal = totalPrice;

    const orderItem: OrderItem = {
      cart_item_id:
        existingItem?.cart_item_id || `cart-${Date.now()}-${Math.random()}`,
      item_id: selectedVariant.item_id,
      name: selectedVariant.name,
      quantity,
      price: selectedVariant.price / 100,
      calculatedSubtotal,
      components,
      selections: [],
      notes: comments.trim() || undefined,
    };

    if (mode === "edit" && onUpdateItem) {
      onUpdateItem(orderItem);
    } else {
      addItem(orderItem);
    }
    onClose();
  };

  const getCategoryName = () => {
    const category = categories.find(
      (cat) => cat.categoryId === menuItem?.category_id
    );
    return category?.name || "Menu Item";
  };

  if (!menuItem) return null;

  return (
    <Modal
      visible={visible}
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center">
        <View className="bg-white rounded-2xl m-6 flex-1 max-h-[80%] w-[90%] max-w-3xl">
          {/* Header */}
          <View className="p-6 border-b border-gray-200">
            <View className="flex-row justify-between items-start">
              <View className="flex-1">
                <Text className="text-2xl font-bold text-gray-800">
                  {selectedVariant?.name || menuItem.name}
                </Text>
                <Text className="text-lg text-gray-500">
                  {getCategoryName()}
                </Text>
                <Text className="text-xl font-bold text-purple-600">
                  {selectedVariant
                    ? `$${(selectedVariant.price / 100).toFixed(2)}`
                    : variants.length === 1
                      ? `$${(variants[0].price / 100).toFixed(2)}`
                      : `From $${Math.min(...variants.map((v) => v.price / 100)).toFixed(2)}`}
                </Text>
              </View>
              <Image
                source={{ uri: formatImageUrl([], menuItem.name) }}
                className="w-24 h-24 rounded-lg bg-gray-200"
                resizeMode="cover"
              />
            </View>
          </View>

          {/* Content */}
          <ScrollView className="flex-1 p-6">
            {/* Variant Selection */}
            {hasMultipleVariants && (
              <View className="mb-6">
                <Text className="text-lg font-semibold mb-3">
                  Choose Option
                </Text>
                {variants.map((variant) => (
                  <TouchableOpacity
                    key={variant.item_id}
                    className={`p-4 mb-2 rounded-xl border-2 ${
                      selectedVariant?.item_id === variant.item_id
                        ? "border-purple-600 bg-purple-50"
                        : "border-gray-200"
                    }`}
                    onPress={() => setSelectedVariant(variant)}
                  >
                    <View className="flex-row justify-between">
                      <Text className="text-lg font-medium">
                        {variant.name}
                      </Text>
                      <Text className="text-lg font-bold text-purple-600">
                        ${(variant.price / 100).toFixed(2)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {selectedVariant && (
              <>
                {/* Quantity */}
                <View className="bg-gray-50 rounded-xl p-4 mb-6">
                  <View className="flex-row justify-between items-center">
                    <Text className="text-lg font-semibold">Quantity</Text>
                    <View className="flex-row items-center gap-3">
                      <TouchableOpacity
                        className="w-10 h-10 rounded-full bg-white items-center justify-center"
                        onPress={() => setQuantity(Math.max(1, quantity - 1))}
                      >
                        <Ionicons name="remove" size={20} color="#9333EA" />
                      </TouchableOpacity>
                      <Text className="text-xl font-bold w-8 text-center">
                        {quantity}
                      </Text>
                      <TouchableOpacity
                        className="w-10 h-10 rounded-full bg-white items-center justify-center"
                        onPress={() => setQuantity(quantity + 1)}
                      >
                        <Ionicons name="add" size={20} color="#9333EA" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Customizations */}
                {rules.map((rule) => {
                  const selections = ruleSelections[rule.rule_id] || [];
                  const totalSelected = selections.reduce((sum, sel) => sum + sel.quantity, 0);
                  const isValid = totalSelected >= rule.min_selection && totalSelected <= rule.max_selection;
                  
                  return (
                    <View key={rule.rule_id} className="mb-6">
                      <View className="flex-row items-center justify-between mb-3">
                        <Text className="text-lg font-semibold">
                          {rule.group_name}
                        </Text>
                        <Text className={`text-sm font-medium ${isValid ? 'text-green-600' : 'text-red-500'}`}>
                          {totalSelected}/{rule.min_selection}-{rule.max_selection}
                        </Text>
                      </View>
                      {!isValid && (
                        <Text className="text-sm text-red-500 mb-2">
                          {totalSelected < rule.min_selection 
                            ? `Select at least ${rule.min_selection} item${rule.min_selection > 1 ? 's' : ''}`
                            : `Maximum ${rule.max_selection} selection${rule.max_selection > 1 ? 's' : ''} allowed`}
                        </Text>
                      )}
                    <View className="flex-row flex-wrap gap-2">
                      {rule.components?.map((component) => {
                        const selection = ruleSelections[rule.rule_id]?.find(
                          (s) => s.component_id === component.component_id
                        );
                        const isSelected = !!selection;

                        return (
                          <TouchableOpacity
                            key={component.component_id}
                            className={`p-3 rounded-lg border-2 flex-1 min-w-[45%] ${
                              isSelected
                                ? "border-purple-500 bg-purple-50"
                                : "border-gray-200"
                            }`}
                            onPress={() =>
                              toggleComponent(rule.rule_id, rule, component)
                            }
                          >
                            <Text className="font-medium">
                              {component.name}
                            </Text>
                            {component.upcharge_price > 0 && (
                              <Text className="text-sm text-purple-600">
                                +${(component.upcharge_price / 100).toFixed(2)}
                              </Text>
                            )}

                            {isSelected && (
                              <View className="flex-row items-center gap-2 mt-2">
                                <TouchableOpacity
                                  className="w-6 h-6 rounded-full bg-purple-100 items-center justify-center"
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    updateComponentQuantity(
                                      rule.rule_id,
                                      component.component_id,
                                      -1
                                    );
                                  }}
                                >
                                  <Ionicons
                                    name="remove"
                                    size={14}
                                    color="#9333EA"
                                  />
                                </TouchableOpacity>
                                <Text className="font-bold">
                                  {selection.quantity}
                                </Text>
                                <TouchableOpacity
                                  className="w-6 h-6 rounded-full bg-purple-100 items-center justify-center"
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    updateComponentQuantity(
                                      rule.rule_id,
                                      component.component_id,
                                      1
                                    );
                                  }}
                                >
                                  <Ionicons
                                    name="add"
                                    size={14}
                                    color="#9333EA"
                                  />
                                </TouchableOpacity>
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  );
                })}

                {/* Comments */}
                <View className="mb-6">
                  <Text className="text-lg font-semibold mb-2">
                    Special Instructions
                  </Text>
                  <TextInput
                    className="border border-gray-300 rounded-lg p-3 min-h-[80px]"
                    value={comments}
                    onChangeText={setComments}
                    placeholder="Any special requests?"
                    multiline
                    textAlignVertical="top"
                  />
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer */}
          <View className="p-6 border-t border-gray-200 flex-row gap-3">
            <TouchableOpacity
              className="flex-1 border border-gray-300 rounded-lg py-3"
              onPress={onClose}
            >
              <Text className="text-center text-gray-700 font-semibold">
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-1 rounded-lg py-3 ${
                selectedVariant && validation.isValid ? "bg-purple-600" : "bg-gray-300"
              }`}
              onPress={handleSave}
              disabled={!selectedVariant || !validation.isValid}
            >
              <Text className="text-center text-white font-semibold">
                {!validation.isValid 
                  ? "Complete Selection" 
                  : `${mode === "add" ? "Add" : "Update"} - $${totalPrice.toFixed(2)}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
