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
import { LinearGradient } from "expo-linear-gradient";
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
  mode?: "add" | "edit" | "remove";
  existingItem?: OrderItem;
  onUpdateItem?: (item: OrderItem) => void;
}

type ComponentSelection = {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number;
};

type RuleSelections = Record<number, ComponentSelection[]>;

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
  const [ruleSelections, setRuleSelections] = useState<RuleSelections>({});
  const [totalPrice, setTotalPrice] = useState(0);

  const variants = menuItem?.items || [];
  const hasMultipleVariants = variants.length > 1;

  const rules = useMemo(() => {
    if (!menuItem) return [];
    return allRules.filter((rule) => {
      return rule.category_id === menuItem.category_id;
    });
  }, [menuItem, allRules]);

  useEffect(() => {
    if (!menuItem || !visible) return;

    console.log("menuItem", menuItem);
    console.log("rules", rules);
    console.log("variants", variants);
    console.log("allRules", allRules);

    setQuantity(1);
    setComments("");
    setRuleSelections({});

    if (mode === "edit" && existingItem) {
      const existingVariant = variants.find(
        (v) => v.item_id === existingItem.item_id
      );
      if (existingVariant) {
        setSelectedVariant(existingVariant);
      }
      setQuantity(existingItem.quantity);
      setComments(existingItem.notes || "");

      const initialSelections: RuleSelections = {};
      if (existingItem.components) {
        existingItem.components.forEach((component) => {
          const ruleId = component.ruleId;
          if (ruleId) {
            if (!initialSelections[ruleId]) {
              initialSelections[ruleId] = [];
            }
            initialSelections[ruleId].push({
              component_id: component.component_id,
              component_name:
                component.name || `Component ${component.component_id}`,
              quantity: component.servings_per_item,
              price: component.price_per_serving,
            });
          }
        });
      }
      setRuleSelections(initialSelections);
    } else {
      if (!hasMultipleVariants && variants.length === 1) {
        setSelectedVariant(variants[0]);
      } else {
        setSelectedVariant(null);
      }
    }
  }, [menuItem, visible, mode, existingItem, variants, hasMultipleVariants]);

  useEffect(() => {
    if (!selectedVariant) {
      setTotalPrice(0);
      return;
    }

    const basePriceInDollars = selectedVariant.price / 100;
    let componentsPriceInDollars = 0;

    Object.values(ruleSelections).forEach((selections) => {
      selections.forEach((selection) => {
        componentsPriceInDollars +=
          (selection.price / 100) * selection.quantity;
      });
    });

    const totalInDollars =
      (basePriceInDollars + componentsPriceInDollars) * quantity;
    setTotalPrice(totalInDollars);
  }, [ruleSelections, quantity, selectedVariant]);

  const handleVariantSelect = (variant: ItemVariant) => {
    setSelectedVariant(variant);
  };

  const handleComponentToggle = (
    ruleId: number,
    rule: Rule,
    component: RuleComponent
  ) => {
    setRuleSelections((prev) => {
      const newSelections = { ...prev };
      const currentSelections = newSelections[ruleId] || [];

      const existingIndex = currentSelections.findIndex(
        (sel) => sel.component_id === component.component_id
      );

      if (existingIndex >= 0) {
        newSelections[ruleId] = currentSelections.filter(
          (_, i) => i !== existingIndex
        );
      } else {
        if (currentSelections.length >= rule.max_selection) {
          Alert.alert(
            "Selection Limit Reached",
            `You can only select up to ${rule.max_selection} options for ${rule.group_name}.`
          );
          return prev;
        }

        const newSelection: ComponentSelection = {
          component_id: component.component_id,
          component_name: component.name,
          quantity: 1,
          price: component.upcharge_price || 0,
        };

        newSelections[ruleId] = [...currentSelections, newSelection];
      }

      return newSelections;
    });
  };

  const handleComponentQuantityChange = (
    ruleId: number,
    componentId: number,
    delta: number
  ) => {
    setRuleSelections((prev) => {
      const newSelections = { ...prev };
      const currentSelections = newSelections[ruleId] || [];

      const updatedSelections = currentSelections
        .map((selection) => {
          if (selection.component_id === componentId) {
            const newQuantity = Math.max(0, selection.quantity + delta);
            return newQuantity === 0
              ? null
              : { ...selection, quantity: newQuantity };
          }
          return selection;
        })
        .filter(Boolean) as ComponentSelection[];

      newSelections[ruleId] = updatedSelections;
      return newSelections;
    });
  };

  const handleSaveItem = () => {
    if (!menuItem || !selectedVariant) return;

    const allComponents: any[] = [];
    Object.entries(ruleSelections).forEach(([ruleId, selections]) => {
      selections.forEach((selection) => {
        allComponents.push({
          component_id: selection.component_id,
          name: selection.component_name,
          price_per_serving: selection.price,
          servings_per_item: selection.quantity,
          is_base: false,
          component_type: 0,
          serving_weight: 0,
          ruleId: parseInt(ruleId),
        });
      });
    });

    const orderItem: OrderItem = {
      cart_item_id:
        mode === "edit" && existingItem
          ? existingItem.cart_item_id
          : `cart-${Date.now()}-${Math.random()}`,
      item_id: selectedVariant.item_id,
      name: selectedVariant.name,
      quantity: quantity,
      price: selectedVariant.price / 100,
      components: allComponents,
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

  const getPriceDisplay = () => {
    if (selectedVariant) {
      return `$${(selectedVariant.price / 100).toFixed(2)}`;
    }
    if (variants.length === 1) {
      return `$${(variants[0].price / 100).toFixed(2)}`;
    }
    const prices = variants.map((v) => v.price / 100).sort((a, b) => a - b);
    const minPrice = prices[0];
    const maxPrice = prices[prices.length - 1];
    return minPrice === maxPrice
      ? `$${minPrice.toFixed(2)}`
      : `$${minPrice.toFixed(2)} - $${maxPrice.toFixed(2)}`;
  };

  const isComponentSelected = (ruleId: number, componentId: number) => {
    return (
      ruleSelections[ruleId]?.some((sel) => sel.component_id === componentId) ||
      false
    );
  };

  const getComponentSelection = (ruleId: number, componentId: number) => {
    return ruleSelections[ruleId]?.find(
      (sel) => sel.component_id === componentId
    );
  };

  if (!menuItem) return null;

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center">
        <View className="bg-white rounded-2xl m-6 flex-1 max-h-[80%] w-[90%] max-w-3xl overflow-hidden">
          {/* Header */}
          <View className="p-6 border-b border-gray-200">
            <View className="flex-row justify-between items-start gap-6">
              <View className="flex-1">
                <Text className="text-2xl font-bold text-gray-800 mb-2">
                  {selectedVariant ? selectedVariant.name : menuItem.name}
                </Text>
                <Text className="text-lg font-medium text-gray-500 mb-1">
                  {getCategoryName()}
                </Text>
                <Text className="text-xl font-bold text-purple-600">
                  {getPriceDisplay()}
                </Text>
              </View>
              <View className="w-28 h-24 rounded-lg overflow-hidden shadow-md">
                <LinearGradient
                  colors={["#F3F4F6", "#E5E7EB", "#D1D5DB"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  className="flex-1 items-center justify-center"
                >
                  <Ionicons name="camera" size={24} color="#9CA3AF" />
                  <Image
                    source={{ uri: formatImageUrl([], menuItem.name) }}
                    className="absolute inset-0 w-full h-full opacity-90"
                    resizeMode="cover"
                    onError={() => {}}
                  />
                </LinearGradient>
              </View>
            </View>
          </View>

          {/* Content */}
          <ScrollView className="flex-1">
            <View className="p-6 space-y-8">
              {/* Variant Selection */}
              {hasMultipleVariants && (
                <View className="space-y-4">
                  <Text className="text-lg font-semibold text-gray-700">
                    Choose Your Option
                  </Text>
                  <View className="space-y-3">
                    {variants.map((variant) => (
                      <TouchableOpacity
                        key={variant.item_id}
                        className={`p-4 rounded-xl border-2 ${
                          selectedVariant?.item_id === variant.item_id
                            ? "border-purple-600 bg-purple-50"
                            : "border-gray-200 bg-white"
                        }`}
                        onPress={() => handleVariantSelect(variant)}
                        activeOpacity={0.8}
                      >
                        <View className="flex-row justify-between items-center">
                          <View className="flex-1">
                            <Text className="text-lg font-semibold text-gray-800">
                              {variant.name}
                            </Text>
                          </View>
                          <Text className="text-lg font-bold text-purple-600">
                            ${(variant.price / 100).toFixed(2)}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* Quantity Selection */}
              {selectedVariant && (
                <LinearGradient
                  colors={["#F8FAFC", "#FFFFFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  className="rounded-2xl p-6 border border-purple-100"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1">
                      <Text className="text-xl font-bold text-gray-800 mb-1">
                        Quantity
                      </Text>
                      <Text className="text-sm text-gray-500">
                        How many would you like?
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-4 bg-white rounded-full p-2 shadow-lg border border-gray-100">
                      <TouchableOpacity
                        className="w-12 h-12 rounded-full bg-gray-50 items-center justify-center"
                        onPress={() => setQuantity(Math.max(1, quantity - 1))}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="remove" size={20} color="#9333EA" />
                      </TouchableOpacity>
                      <View className="bg-purple-600 rounded-full w-16 h-12 items-center justify-center">
                        <Text className="text-xl font-bold text-white">
                          {quantity}
                        </Text>
                      </View>
                      <TouchableOpacity
                        className="w-12 h-12 rounded-full bg-gray-50 items-center justify-center"
                        onPress={() => setQuantity(quantity + 1)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="add" size={20} color="#9333EA" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </LinearGradient>
              )}

              {/* Rules/Customizations */}
              {selectedVariant && rules.length > 0 && (
                <View className="space-y-6">
                  <Text className="text-2xl font-bold text-gray-800 text-center">
                    Customize Your Order
                  </Text>

                  {rules.map((rule, index) => (
                    <View key={`rule-${rule.rule_id}-${rule.category_id}-${index}`} className="space-y-4">
                      <Text className="text-xl font-bold text-gray-800">
                        {rule.group_name}
                      </Text>
                      <View className="flex-row flex-wrap justify-between gap-4">
                        {rule.components?.map((component, componentIndex) => {
                          const isSelected = isComponentSelected(
                            rule.rule_id,
                            component.component_id
                          );
                          const selection = getComponentSelection(
                            rule.rule_id,
                            component.component_id
                          );

                          return (
                            <TouchableOpacity
                              key={`component-${component.component_id}-${rule.rule_id}-${componentIndex}`}
                              className={`relative p-4 rounded-xl border-2 w-[48%] ${
                                isSelected
                                  ? "border-purple-500 shadow-md"
                                  : "border-gray-200 bg-white"
                              }`}
                              style={{
                                backgroundColor: isSelected
                                  ? "rgba(147, 51, 234, 0.05)"
                                  : "white",
                              }}
                              onPress={() =>
                                handleComponentToggle(
                                  rule.rule_id,
                                  rule,
                                  component
                                )
                              }
                              activeOpacity={0.8}
                            >
                              <View
                                className={`absolute top-3 right-3 w-6 h-6 rounded-full border-2 items-center justify-center ${
                                  isSelected
                                    ? "bg-purple-600 border-purple-600"
                                    : "border-gray-300 bg-white"
                                }`}
                              >
                                {isSelected && (
                                  <Text className="text-white text-xs font-bold">
                                    ✓
                                  </Text>
                                )}
                              </View>

                              <View className="pr-8">
                                <Text className="font-semibold text-gray-800 mb-1">
                                  {component.name}
                                </Text>
                                {component.upcharge_price > 0 && (
                                  <Text className="text-purple-600 font-bold text-sm">
                                    +$
                                    {(component.upcharge_price / 100).toFixed(
                                      2
                                    )}
                                  </Text>
                                )}

                                {isSelected && selection && (
                                  <View className="flex-row items-center gap-2 mt-3">
                                    <TouchableOpacity
                                      className="w-8 h-8 rounded-full bg-white border border-purple-300 items-center justify-center"
                                      onPress={(e) => {
                                        e.stopPropagation();
                                        handleComponentQuantityChange(
                                          rule.rule_id,
                                          component.component_id,
                                          -1
                                        );
                                      }}
                                      activeOpacity={0.7}
                                    >
                                      <Ionicons
                                        name="remove"
                                        size={12}
                                        color="#9333EA"
                                      />
                                    </TouchableOpacity>
                                    <View className="bg-purple-600 rounded-full w-8 h-8 items-center justify-center">
                                      <Text className="text-sm font-bold text-white">
                                        {selection.quantity}
                                      </Text>
                                    </View>
                                    <TouchableOpacity
                                      className="w-8 h-8 rounded-full bg-white border border-purple-300 items-center justify-center"
                                      onPress={(e) => {
                                        e.stopPropagation();
                                        handleComponentQuantityChange(
                                          rule.rule_id,
                                          component.component_id,
                                          1
                                        );
                                      }}
                                      activeOpacity={0.7}
                                    >
                                      <Ionicons
                                        name="add"
                                        size={12}
                                        color="#9333EA"
                                      />
                                    </TouchableOpacity>
                                  </View>
                                )}
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Special Instructions */}
              {selectedVariant && (
                <LinearGradient
                  colors={["#F9FAFB", "#FFFFFF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  className="rounded-2xl p-6 border border-gray-200"
                >
                  <View className="mb-4">
                    <Text className="text-xl font-bold text-gray-800 mb-1">
                      Special Instructions
                    </Text>
                    <Text className="text-sm text-gray-500">
                      Any special requests or modifications?
                    </Text>
                  </View>
                  <TextInput
                    className="min-h-[100px] border-2 rounded-xl p-4 bg-white text-gray-800"
                    value={comments}
                    onChangeText={setComments}
                    placeholder="e.g., Extra crispy, no onions, sauce on the side..."
                    placeholderTextColor="#9CA3AF"
                    multiline
                    textAlignVertical="top"
                    style={{
                      borderColor: comments ? "#9333EA" : "#E5E7EB",
                    }}
                  />
                </LinearGradient>
              )}
            </View>
          </ScrollView>

          {/* Footer */}
          <View className="p-6 border-t border-gray-200">
            <View className="flex-row gap-4">
              <TouchableOpacity
                className="flex-1 bg-transparent border border-gray-300 rounded-xl py-4 items-center"
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text className="text-lg text-gray-700 font-semibold">
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                className={`flex-1 rounded-xl py-4 items-center ${
                  selectedVariant ? "bg-purple-600" : "bg-gray-300"
                }`}
                onPress={handleSaveItem}
                disabled={!selectedVariant}
                activeOpacity={0.8}
              >
                <Text
                  className={`text-lg font-semibold ${
                    selectedVariant ? "text-white" : "text-gray-500"
                  }`}
                >
                  {`${mode === "add" ? "Add to Cart" : "Update Item"} - $${totalPrice.toFixed(2)}`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
