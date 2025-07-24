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
import type { BaseMenuItem, ItemVariant, Component, OrderItem, Rule } from "../interfaces";

interface CartItemData {
  stagingOrderItemId: number;
  base_item_id: number;
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number;
  comments?: string;
  components: ComponentSelection[];
  image?: string[];
  category_id: number;
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number;
}

interface ItemModalProps {
  visible: boolean;
  onClose: () => void;
  menuItem?: BaseMenuItem;
  mode?: 'add' | 'edit' | 'remove';
  existingItem?: OrderItem;
  onUpdateItem?: (item: OrderItem) => void;
}

interface RuleState {
  ruleId: number;
  groupName: string;
  minSelection: number;
  maxSelection: number;
  selectedOptions: Map<number, ComponentSelection>;
}

type ModalScreen = 'variant' | 'rules';

export default function ItemModal({ 
  visible, 
  onClose, 
  menuItem: propMenuItem, 
  mode: propMode = 'add',
  existingItem,
  onUpdateItem 
}: ItemModalProps) {
  const { updateItem, addItem } = useOrderStore();
  const { rules: allRules, categories } = useAppStore();
  
  const [quantity, setQuantity] = useState(1);
  const [comments, setComments] = useState("");
  const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(null);
  const [currentScreen, setCurrentScreen] = useState<ModalScreen>('variant');
  const [ruleStates, setRuleStates] = useState<Map<number, RuleState>>(new Map());
  const [totalPrice, setTotalPrice] = useState(0);
  const [isCommentsFocused, setIsCommentsFocused] = useState(false);

  const menuItem = propMenuItem;
  const mode = propMode;
  const variants = menuItem?.items || [];
  
  // Sort variants by item_id ascending so sizes/options appear in logical order
  const sortedVariants = useMemo(() => {
    return [...variants].sort((a, b) => a.item_id - b.item_id);
  }, [variants]);
  
  const hasMultipleVariants = variants.length > 1;
  
  // Get rules for the base item's category AND item-specific rules for any variants
  const rules = useMemo(() => {
    if (!menuItem) return [];
    return allRules.filter(rule => {
      // Include category-based rules
      if (rule.categoryId === menuItem.category_id) return true;
      // Include item-specific rules for any variant of this base item
      if (rule.itemId && menuItem.items.some(item => item.item_id === rule.itemId)) return true;
      return false;
    });
  }, [menuItem, allRules]);

  // Reset state when modal opens or menuItem changes
  useEffect(() => {
    if (!menuItem || !visible) return;
    
    // Reset all state
    setQuantity(1);
    setComments("");
    setRuleStates(new Map());
    
    // Handle variant selection
    if (mode === "edit" && existingItem) {
      // Find the variant that matches the existing item
      const existingVariant = variants.find(v => v.item_id === existingItem.itemId);
      if (existingVariant) {
        setSelectedVariant(existingVariant);
        setCurrentScreen(hasMultipleVariants ? 'variant' : 'rules');
      }
      setQuantity(existingItem.quantity);
      setComments(existingItem.notes || "");
    } else {
      // Add mode
      if (hasMultipleVariants) {
        setSelectedVariant(null);
        setCurrentScreen('variant');
      } else {
        // Single variant - select it automatically and go to rules
        setSelectedVariant(sortedVariants[0]);
        setCurrentScreen('rules');
      }
    }
  }, [menuItem, visible, mode]);

  // Initialize rules when modal opens and rules are available
  useEffect(() => {
    if (!menuItem || !visible || rules.length === 0) return;
    
    const newRuleStates = new Map<number, RuleState>();

    if (mode === "edit" && existingItem) {
      // Initialize from existing item
      rules.forEach((rule) => {
        const existingSelections = new Map<number, ComponentSelection>();
        
        // Find existing components that match this rule's components
        if (existingItem.components) {
          existingItem.components.forEach((component) => {
            // First try to match by ruleId (most reliable)
            const matchByRuleId = component.ruleId === rule.ruleId;
            // Then try to match by componentId within rule components
            const ruleComponent = rule.components?.find(rc => rc.componentId === component.componentId);
            
            if (matchByRuleId) {
              existingSelections.set(component.componentId, {
                component_id: component.componentId,
                component_name: component.name || `Component ${component.componentId}`,
                quantity: component.servingsPerItem,
                price: component.pricePerServing,
              });
            } else if (ruleComponent) {
              existingSelections.set(component.componentId, {
                component_id: component.componentId,
                component_name: component.name || ruleComponent.name || `Component ${component.componentId}`,
                quantity: component.servingsPerItem,
                price: component.pricePerServing,
              });
            }
          });
        }

        const ruleState: RuleState = {
          ruleId: rule.ruleId,
          groupName: rule.groupName,
          minSelection: rule.minSelection,
          maxSelection: rule.maxSelection,
          selectedOptions: existingSelections,
        };
        newRuleStates.set(rule.ruleId, ruleState);
      });
    } else {
      // Initialize empty rule states for add mode
      rules.forEach((rule) => {
        const ruleState: RuleState = {
          ruleId: rule.ruleId,
          groupName: rule.groupName,
          minSelection: rule.minSelection,
          maxSelection: rule.maxSelection,
          selectedOptions: new Map<number, ComponentSelection>(),
        };
        newRuleStates.set(rule.ruleId, ruleState);
      });
    }

    setRuleStates(newRuleStates);
  }, [menuItem, visible, rules.length, mode]);

  // Calculate total price whenever selections change
  useEffect(() => {
    if (!selectedVariant) {
      setTotalPrice(0);
      return;
    }
    
    const basePriceInDollars = selectedVariant.price / 100;
    let componentsPriceInDollars = 0;
    
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) => {
        componentsPriceInDollars += (selection.price / 100) * selection.quantity;
      });
    });
    
    const totalInDollars = (basePriceInDollars + componentsPriceInDollars) * quantity;
    setTotalPrice(totalInDollars);
  }, [ruleStates, quantity, selectedVariant]);

  const handleVariantSelect = (variant: ItemVariant) => {
    setSelectedVariant(variant);
    setCurrentScreen('rules');
  };

  const handleSaveItem = (cartItem: CartItemData) => {
    const orderItem: OrderItem = {
      cartItemId: mode === 'edit' && existingItem ? existingItem.cartItemId : `cart-${Date.now()}-${Math.random()}`,
      itemId: cartItem.item_id,
      name: cartItem.item_name,
      quantity: cartItem.quantity,
      price: cartItem.base_price / 100,
      components: cartItem.components.map(comp => {
        // Find which rule this component belongs to
        let componentRuleId: number | undefined;
        ruleStates.forEach((ruleState, ruleId) => {
          if (ruleState.selectedOptions.has(comp.component_id)) {
            componentRuleId = ruleId;
          }
        });
        
        return {
          componentId: comp.component_id,
          name: comp.component_name,
          pricePerServing: comp.price,
          servingsPerItem: comp.quantity,
          isBase: false,
          componentType: 0,
          servingWeight: 0,
          ruleId: componentRuleId,
        };
      }),
      selections: [],
      notes: cartItem.comments,
    };

    if (mode === 'edit' && onUpdateItem) {
      onUpdateItem(orderItem);
    } else {
      addItem(orderItem);
    }
    onClose();
  };

  const handleClose = () => {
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
      
      if (!ruleState) {
        return prev;
      }

      const newSelections = new Map(ruleState.selectedOptions);
      const wasSelected = newSelections.has(componentId);
      
      if (wasSelected) {
        newSelections.delete(componentId);
      } else {
        if (newSelections.size >= ruleState.maxSelection) {
          Alert.alert(
            "Selection Limit Reached",
            `You can only select up to ${ruleState.maxSelection} options for ${ruleState.groupName}.`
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
      
      const updatedRuleState = { ...ruleState, selectedOptions: newSelections };
      newStates.set(ruleId, updatedRuleState);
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

  const buildCartItem = () => {
    if (!menuItem || !selectedVariant) return;
    
    const allComponents: ComponentSelection[] = [];
    ruleStates.forEach((ruleState) => {
      ruleState.selectedOptions.forEach((selection) =>
        allComponents.push(selection)
      );
    });

    const cartItem: CartItemData = {
      stagingOrderItemId: Date.now(),
      base_item_id: menuItem.base_item_id,
      item_id: selectedVariant.item_id,
      item_name: selectedVariant.name,
      quantity: quantity,
      base_price: selectedVariant.price,
      comments: comments.trim() || undefined,
      components: allComponents,
      category_id: menuItem.category_id,
    };

    handleSaveItem(cartItem);
  };

  // Don't render if no menu item
  if (!menuItem) return null;

  const renderVariantSelection = () => (
    <ScrollView className="flex-1 p-6">
      <View className="space-y-4">
        <Text className="text-lg font-semibold text-gray-700 mb-4">Choose Your Option</Text>
        <View className="space-y-3">
          {sortedVariants.map((variant) => (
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
                  <Text className="text-lg font-semibold text-gray-800">{variant.name}</Text>
                </View>
                <Text className="text-lg font-bold text-purple-600">
                  ${(variant.price / 100).toFixed(2)}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );

  const renderRulesSelection = () => (
    <ScrollView className="flex-1">
      <View className="p-6 space-y-8">
        {/* Quantity Selection - Modernized */}
        <LinearGradient
          colors={['#F8FAFC', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          className="rounded-2xl p-6 border border-purple-100"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-xl font-bold text-gray-800 mb-1">Quantity</Text>
              <Text className="text-sm text-gray-500">How many would you like?</Text>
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
                <Text className="text-xl font-bold text-white">{quantity}</Text>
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

        {/* Customization Options - Flat Structure */}
        {rules.length > 0 && (
          <View className="space-y-6">
            <View className="text-center">
              <Text className="text-2xl font-bold text-gray-800">Customize Your Order</Text>
            </View>

            <View className="flex-row flex-wrap justify-between gap-4">
              {rules.flatMap((rule) => {
                const ruleState = ruleStates.get(rule.ruleId);
                if (!ruleState || !rule.components) return [];

                return rule.components
                  .filter(
                    (component, index, array) =>
                      // Deduplicate components by componentId
                      array.findIndex(c => c.componentId === component.componentId) === index
                  )
                  .map((component) => {
                    const isSelected = ruleState.selectedOptions.has(component.componentId);
                    const selection = ruleState.selectedOptions.get(component.componentId);
                    const upchargePrice = component.upchargePrice || 0;

                    return (
                      <TouchableOpacity
                        key={`${rule.ruleId}-${component.componentId}`}
                        className={`relative p-4 rounded-xl border-2 w-[48%] ${
                          isSelected
                            ? "border-purple-500 shadow-md transform scale-102"
                            : "border-gray-200 bg-white"
                        }`}
                        style={{
                          backgroundColor: isSelected 
                            ? 'rgba(147, 51, 234, 0.05)' 
                            : 'white',
                          transform: isSelected ? [{ scale: 1.02 }] : [{ scale: 1 }],
                        }}
                        onPress={() =>
                          handleComponentToggle(rule.ruleId, component.componentId, component.name, upchargePrice)
                        }
                        activeOpacity={0.8}
                      >
                        {/* Selection Indicator */}
                        <View
                          className={`absolute top-3 right-3 w-6 h-6 rounded-full border-2 items-center justify-center ${
                            isSelected ? "bg-purple-600 border-purple-600" : "border-gray-300 bg-white"
                          }`}
                        >
                          {isSelected && <Text className="text-white text-xs font-bold">✓</Text>}
                        </View>

                        <View className="pr-8">
                          <Text className="font-semibold text-gray-800 mb-1">{component.name}</Text>
                          {upchargePrice > 0 && (
                            <Text className="text-purple-600 font-bold text-sm">
                              +${(upchargePrice / 100).toFixed(2)}
                            </Text>
                          )}

                          {/* Quantity Controls for Selected Items */}
                          {isSelected && selection && (
                            <View className="flex-row items-center gap-2 mt-3">
                              <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-white border border-purple-300 items-center justify-center"
                                onPress={(e) => {
                                  e.stopPropagation();
                                  handleComponentQuantityChange(rule.ruleId, component.componentId, -1);
                                }}
                                activeOpacity={0.7}
                              >
                                <Ionicons name="remove" size={12} color="#9333EA" />
                              </TouchableOpacity>
                              <View className="bg-purple-600 rounded-full w-8 h-8 items-center justify-center">
                                <Text className="text-sm font-bold text-white">{selection.quantity}</Text>
                              </View>
                              <TouchableOpacity
                                className="w-8 h-8 rounded-full bg-white border border-purple-300 items-center justify-center"
                                onPress={(e) => {
                                  e.stopPropagation();
                                  handleComponentQuantityChange(rule.ruleId, component.componentId, 1);
                                }}
                                activeOpacity={0.7}
                              >
                                <Ionicons name="add" size={12} color="#9333EA" />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  });
              })}
            </View>
          </View>
        )}

        {/* Special Instructions - Modernized */}
        <LinearGradient
          colors={['#F9FAFB', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          className="rounded-2xl p-6 border border-gray-200"
        >
          <View className="mb-4">
            <Text className="text-xl font-bold text-gray-800 mb-1">Special Instructions</Text>
            <Text className="text-sm text-gray-500">Any special requests or modifications?</Text>
          </View>
          <TextInput
            className="min-h-[100px] border-2 rounded-xl p-4 bg-white text-gray-800 outline-none"
            value={comments}
            onChangeText={setComments}
            placeholder="e.g., Extra crispy, no onions, sauce on the side..."
            placeholderTextColor="#9CA3AF"
            multiline
            textAlignVertical="top"
            style={{
              borderColor: (comments || isCommentsFocused) ? '#9333EA' : '#E5E7EB',
            }}
            onFocus={() => setIsCommentsFocused(true)}
            onBlur={() => setIsCommentsFocused(false)}
          />
        </LinearGradient>
      </View>
    </ScrollView>
  );

  const canProceed = () => {
    if (currentScreen === 'variant') {
      return selectedVariant !== null;
    }
    // Always allow proceeding on rules screen - customizations are optional
    return true;
  };

  const getActionButtonText = () => {
    if (currentScreen === 'variant') {
      return selectedVariant ? 'Continue to Customize' : 'Select an Option';
    }
    return `${mode === "add" ? "Add to Cart" : "Update Item"} - $${totalPrice.toFixed(2)}`;
  };

  const handleActionButton = () => {
    if (currentScreen === 'variant') {
      if (selectedVariant) {
        if (rules.length > 0) {
          setCurrentScreen('rules');
        } else {
          // No rules, go straight to cart
          buildCartItem();
        }
      }
    } else {
      buildCartItem();
    }
  };

  const getCategoryName = () => {
    const category = categories.find(cat => cat.categoryId === menuItem.category_id);
    return category?.name || "Menu Item";
  };

  const getPriceDisplay = () => {
    if (selectedVariant) {
      return `$${(selectedVariant.price / 100).toFixed(2)}`;
    }
    if (variants.length === 1) {
      return `$${(variants[0].price / 100).toFixed(2)}`;
    }
    const prices = variants.map(v => v.price / 100).sort((a, b) => a - b);
    const minPrice = prices[0];
    const maxPrice = prices[prices.length - 1];
    return minPrice === maxPrice 
      ? `$${minPrice.toFixed(2)}` 
      : `$${minPrice.toFixed(2)} - $${maxPrice.toFixed(2)}`;
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-black/50 justify-center items-center">
        <View className="bg-white rounded-2xl m-6 flex-1 max-h-[80%] w-[90%] max-w-3xl overflow-hidden">
          {menuItem && (
            <>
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
                      colors={['#F3F4F6', '#E5E7EB', '#D1D5DB']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      className="flex-1 items-center justify-center"
                    >
                      <Ionicons name="camera" size={24} color="#9CA3AF" />
                      <Image
                        source={{ uri: formatImageUrl([], menuItem.name) }}
                        className="absolute inset-0 w-full h-full opacity-90"
                        resizeMode="cover"
                        onError={() => {
                          // Image failed to load, keep showing placeholder
                        }}
                      />
                    </LinearGradient>
                  </View>
                </View>
              </View>

              {/* Navigation Bar */}
              {hasMultipleVariants && (
                <View className="flex-row bg-gray-50 border-b border-gray-200">
                  <TouchableOpacity
                    className={`flex-1 py-3 px-4 ${
                      currentScreen === 'variant'
                        ? 'border-b-2 border-purple-600 bg-white'
                        : ''
                    }`}
                    onPress={() => setCurrentScreen('variant')}
                    activeOpacity={0.7}
                  >
                    <Text className={`text-center font-semibold ${
                      currentScreen === 'variant' 
                        ? 'text-purple-600' 
                        : 'text-gray-600'
                    }`}>
                      1. Options
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    className={`flex-1 py-3 px-4 ${
                      currentScreen === 'rules'
                        ? 'border-b-2 border-purple-600 bg-white'
                        : ''
                    }`}
                    onPress={() => selectedVariant && setCurrentScreen('rules')}
                    disabled={!selectedVariant}
                    activeOpacity={0.7}
                  >
                    <Text className={`text-center font-semibold ${
                      currentScreen === 'rules' 
                        ? 'text-purple-600' 
                        : selectedVariant 
                          ? 'text-gray-600' 
                          : 'text-gray-400'
                    }`}>
                      2. Customize
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Content */}
              <View className="flex-1">
                {currentScreen === 'variant' ? renderVariantSelection() : renderRulesSelection()}
              </View>

              {/* Footer */}
              <View className="p-6 border-t border-gray-200">
                <View className="flex-row gap-4">
                  <TouchableOpacity
                    className="flex-1 bg-transparent border border-gray-300 rounded-xl py-4 items-center"
                    onPress={handleClose}
                    activeOpacity={0.7}
                  >
                    <Text className="text-lg text-gray-700 font-semibold">Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    className={`flex-1 rounded-xl py-4 items-center ${
                      canProceed() 
                        ? "bg-purple-600" 
                        : "bg-gray-300"
                    }`}
                    onPress={handleActionButton}
                    disabled={!canProceed()}
                    activeOpacity={0.8}
                  >
                    <Text className={`text-lg font-semibold ${
                      canProceed() ? "text-white" : "text-gray-500"
                    }`}>
                      {getActionButtonText()}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}