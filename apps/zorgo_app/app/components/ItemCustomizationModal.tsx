"use client"

import React, { useState, useMemo, useEffect, useRef } from "react"
import { View, Text, Modal, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from "react-native"
import { MaterialIcons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { saveItemToCart } from "../redux/slices/salesSlice";
import { MenuItem, OrderItem, OrderComponent } from "../interfaces";

interface ItemModalProps {
  visible: boolean
  onClose: () => void
}

interface ComponentSelection {
  component_id: number
  quantity: number
  upcharge_price: number
}

export default function ItemModal({ visible, onClose }: ItemModalProps) {
  const dispatch = useAppDispatch();
  const itemCustomization = useAppSelector((state) => state.sales.itemCustomization);
  const menuItem = itemCustomization?.menuItem;
  const baseItem = itemCustomization?.baseItem;
  
  // Get all menu items to find variants for the base item
  const allMenuItems = useAppSelector((state) => state.restaurant.MenuItems);
  const variants = useMemo(() => {
    if (!baseItem) return [];
    return allMenuItems.filter(item => item.base_item_id === baseItem.base_item_id);
  }, [baseItem, allMenuItems]);

  // State for variant selection
  const [selectedVariant, setSelectedVariant] = useState<MenuItem | null>(null);
  const [showVariantSelection, setShowVariantSelection] = useState(false);
  
  const [selections, setSelections] = useState<Map<number, ComponentSelection>>(new Map())
  const [quantity, setQuantity] = useState(1)
  const [specialInstructions, setSpecialInstructions] = useState("")
  const [showPriceBreakdown, setShowPriceBreakdown] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const scrollViewRef = useRef<ScrollView>(null)
  const [currentScrollY, setCurrentScrollY] = useState(0)

  // Initialize state when modal opens
  useEffect(() => {
    console.log("🔍 [ItemModal] Modal state:", { 
      menuItem: !!menuItem, 
      baseItem: !!baseItem, 
      variants: variants.length,
      visible 
    });
    
    if (visible) {
      if (menuItem) {
        // Direct MenuItem provided - use it directly
        setSelectedVariant(menuItem);
        setShowVariantSelection(false);
      } else if (baseItem && variants.length > 0) {
        // BaseItem provided - show variant selection
        if (variants.length === 1) {
          // Only one variant - select it automatically
          setSelectedVariant(variants[0]);
          setShowVariantSelection(false);
        } else {
          // Multiple variants - show selection UI
          setSelectedVariant(null);
          setShowVariantSelection(true);
        }
      }
      
      // Reset other state
      setSelections(new Map());
      setQuantity(1);
      setSpecialInstructions("");
    }
  }, [menuItem, baseItem, variants, visible])

  // Create component names map for price breakdown
  const componentNames = useMemo(() => {
    const names = new Map<number, string>()
    selectedVariant?.rules.forEach((rule) => {
      rule.components?.forEach((component) => {
        names.set(component.component_id, component.name)
      })
    })
    return names
  }, [selectedVariant])

  // Get display name - use baseItem name if available, otherwise selectedVariant name
  const displayName = baseItem?.name || selectedVariant?.name || "Unknown Item"
  const displayPrice = selectedVariant?.price || 0

  // Validate selections against rules
  const isValid = useMemo(() => {
    if (!selectedVariant) return false

    return selectedVariant.rules.every((rule) => {
      const ruleSelections = rule.components?.filter((component) => {
        const selection = selections.get(component.component_id)
        return selection && selection.quantity > 0
      }) || []

      return ruleSelections.length >= rule.min_selection && ruleSelections.length <= rule.max_selection
    })
  }, [selectedVariant, selections])

  // Calculate total price
  const totalPrice = useMemo(() => {
    if (!selectedVariant) return 0

    const basePrice = selectedVariant.price
    const addOnsTotal = Array.from(selections.values()).reduce(
      (total, selection) => total + selection.upcharge_price * selection.quantity,
      0,
    )

    return basePrice + addOnsTotal
  }, [selectedVariant, selections])

  const handleSelectionChange = (componentId: number, selection: ComponentSelection | null) => {
    const newSelections = new Map(selections)
    if (selection) {
      newSelections.set(componentId, selection)
    } else {
      newSelections.delete(componentId)
    }
    setSelections(newSelections)
    
    // Auto-scroll to next incomplete section after a brief delay
    setTimeout(() => {
      scrollToNextIncompleteSection(newSelections)
    }, 300)
  }

  const scrollToNextIncompleteSection = (currentSelections: Map<number, ComponentSelection>) => {
    if (!selectedVariant || !scrollViewRef.current) return

    // Find the first incomplete section
    let firstIncompleteIndex = -1
    let completedSections = 0
    
    for (let i = 0; i < selectedVariant.rules.length; i++) {
      const rule = selectedVariant.rules[i]
      const selectedCount = rule.components?.filter((component) => {
        const selection = currentSelections.get(component.component_id)
        return selection && selection.quantity > 0
      }).length || 0

      // Use same completion logic as visual display
      const isComplete = rule.min_selection === 0 
        ? selectedCount > 0 && selectedCount <= rule.max_selection
        : selectedCount >= rule.min_selection && selectedCount <= rule.max_selection
      
      if (isComplete) {
        completedSections++
      } else if (firstIncompleteIndex === -1) {
        firstIncompleteIndex = i
      }
    }

    // Only scroll if we've completed at least one section and there's another section to go to
    if (completedSections > 0 && firstIncompleteIndex > 0) {
      // Calculate approximate scroll position based on completed sections
      const sectionHeight = 300 // Approximate height per section including variants
      const targetY = Math.min(completedSections * sectionHeight, currentScrollY + 200)
      
      scrollViewRef.current.scrollTo({ 
        y: targetY, 
        animated: true 
      })
    }
  }

  const handleAddToCart = async () => {
    if (!isValid || !selectedVariant) return

    setIsLoading(true)

    try {
      // Create OrderComponents from selections
      const orderComponents: OrderComponent[] = []
      
      // Note: StagingMenuItemComplete doesn't have default_components
      // Default components would be handled by the backend
      
      // Add selected components
      Array.from(selections.entries()).forEach(([componentId, selection]) => {
        if (selection.quantity > 0) {
          const existingIndex = orderComponents.findIndex(c => c.component_id === componentId)
          if (existingIndex >= 0) {
            // Update existing component
            orderComponents[existingIndex] = {
              ...orderComponents[existingIndex],
              servings_per_item: selection.quantity,
              upcharge: selection.upcharge_price
            }
          } else {
            // Add new component
            orderComponents.push({
              component_id: componentId,
              servings_per_item: selection.quantity,
              is_base: false,
              price_per_serving: selection.upcharge_price,
              upcharge: selection.upcharge_price
            })
          }
        }
      })

      // Create OrderItem
      const orderItem: OrderItem = {
        item_id: selectedVariant.item_id,
        quantity,
        price: totalPrice,
        components: orderComponents,
        selections: selectedVariant.rules.map(rule => ({
          rule_id: rule.rule_id,
          selections: rule.components?.filter(component => {
            const selection = selections.get(component.component_id)
            return selection && selection.quantity > 0
          }).map(component => {
            const selection = selections.get(component.component_id)!
            return {
              type: "component" as const,
              id: component.component_id,
              quantity: selection.quantity,
              upcharge: selection.upcharge_price
            }
          }) || []
        })),
        notes: specialInstructions.trim() || undefined
      }

      // Generate a unique staging ID
      const stagingOrderItemId = Date.now() + Math.random()
      const cartItem = {
        ...orderItem,
        stagingOrderItemId,
        base_item_id: selectedVariant.base_item_id,
        item_name: selectedVariant.name,
        base_price: selectedVariant.price,
        category_id: selectedVariant.category_id,
        comments: specialInstructions.trim() || undefined
      }

      dispatch(saveItemToCart(cartItem))
      onClose()
    } catch (error) {
      console.error("Error adding item to cart:", error)
    } finally {
      setIsLoading(false)
    }
  }


  const basePrice = selectedVariant?.price || 0
  const addOnsTotal = Array.from(selections.values()).reduce(
    (total, selection) => total + selection.upcharge_price * selection.quantity,
    0,
  )

  return (
    <>
      {/* Main Modal */}
      <Modal visible={visible && (!!menuItem || !!baseItem)} presentationStyle="fullScreen" onRequestClose={onClose}>
        <View className="flex-1 bg-white">
          {/* Header */}
          <View className="px-6 py-4 border-b border-gray-200 bg-white shadow-sm z-10">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                  <Text className="text-3xl font-bold text-gray-900 truncate">
                    {displayName}
                  </Text>
                  <Text className="text-sm text-gray-500 mt-1">
                    Select your preferences below
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                  accessibilityRole="button"
                  accessibilityLabel="Close modal"
                >
                  <MaterialIcons name="close" size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>
            </View>

          {/* Content */}
          <ScrollView 
              ref={scrollViewRef} 
              className="flex-1 overflow-y-auto px-6 py-4"
              showsVerticalScrollIndicator={false}
              onScroll={(event) => setCurrentScrollY(event.nativeEvent.contentOffset.y)}
              scrollEventThrottle={16}
            >
              {/* Variant Selection */}
              {showVariantSelection && (
                <View className="mb-8 p-4 rounded-xl bg-purple-50 border border-purple-200">
                  <Text className="text-xl font-semibold text-gray-700 mb-3">Select a Variant</Text>
                  {variants.map((variant) => (
                    <TouchableOpacity
                      key={variant.item_id}
                      onPress={() => {
                        setSelectedVariant(variant);
                        setShowVariantSelection(false);
                      }}
                      className={`w-full p-4 rounded-lg border-2 flex-row items-center justify-between ${
                        selectedVariant?.item_id === variant.item_id ? "border-purple-600 bg-purple-50" : "border-gray-200 bg-white hover:border-purple-300 transition-colors"
                      }`}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${variant.name} for ${variant.price.toFixed(2)}`}
                    >
                      <View className="flex-1 pr-4">
                        <Text className="text-lg font-medium text-gray-700">{variant.name}</Text>
                        <Text className="text-sm text-gray-500">${variant.price.toFixed(2)}</Text>
                      </View>
                      {selectedVariant?.item_id === variant.item_id && (
                        <View className="w-6 h-6 rounded-full bg-purple-600 flex items-center justify-center">
                          <MaterialIcons name="check" size={16} color="white" />
                        </View>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Item Display */}
              {selectedVariant && (
                <View className="mb-8 p-4 rounded-xl bg-purple-50 border border-purple-200">
                  <Text className="text-xl font-semibold text-gray-700 mb-3">Item Details</Text>
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-lg font-medium text-gray-700">Name:</Text>
                    <Text className="text-lg font-medium text-gray-700">{selectedVariant.name}</Text>
                  </View>
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-lg font-medium text-gray-700">Price:</Text>
                    <Text className="text-lg font-medium text-gray-700">${selectedVariant.price.toFixed(2)}</Text>
                  </View>
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-lg font-medium text-gray-700">Base Item:</Text>
                    <Text className="text-lg font-medium text-gray-700">{baseItem?.name}</Text>
                  </View>
                </View>
              )}

              {/* Rule Groups */}
              {selectedVariant?.rules.map((rule) => {
                const selectedCount = rule.components?.filter((component) => {
                  const selection = selections.get(component.component_id)
                  return selection && selection.quantity > 0
                }).length || 0

                // For sections with min_selection: 0, only consider complete if user has made selections
                // For sections with min_selection > 0, use normal logic
                const isComplete = rule.min_selection === 0 
                  ? selectedCount > 0 && selectedCount <= rule.max_selection
                  : selectedCount >= rule.min_selection && selectedCount <= rule.max_selection
                const isMultiSelect = rule.max_selection > 1

                const getSelectionText = () => {
                  if (rule.min_selection === rule.max_selection) {
                    return `Select ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`
                  }
                  if (rule.min_selection === 0) {
                    return `Select 0-${rule.max_selection} options`
                  }
                  return `Select ${rule.min_selection}-${rule.max_selection} options`
                }

                return (
                  <View key={rule.rule_id} className={`mb-8 ${isComplete ? 'p-4 rounded-xl bg-purple-50 border border-purple-200' : ''}`}>
                    <View className="flex-row items-center justify-between mb-4">
                      <Text className="text-xl font-semibold text-gray-700">{rule.group_name}</Text>
                      <View className="flex-row items-center gap-2">
                        {isComplete && (
                          <MaterialIcons name="check-circle" size={20} color="#7c3aed" />
                        )}
                        <Text className="text-sm text-gray-500">{getSelectionText()}</Text>
                      </View>
                    </View>

                    {/* Progress indicator for multi-select when partially complete */}
                    {isMultiSelect && selectedCount > 0 && selectedCount < rule.max_selection && (
                      <View className="mb-4 p-3 bg-purple-50 rounded-lg border border-purple-200">
                        <Text className="text-sm text-purple-700">
                          {selectedCount}/{rule.max_selection} selected
                        </Text>
                      </View>
                    )}

                    <View className="space-y-3">
                      {rule.components?.map((component) => {
                        const selection = selections.get(component.component_id)
                        const isSelected = selection && selection.quantity > 0
                        const componentQuantity = selection?.quantity || 0

                        const handlePress = () => {
                          if (isMultiSelect) {
                            // For multi-select, toggle selection with quantity 1
                            if (isSelected) {
                              handleSelectionChange(component.component_id, null)
                            } else {
                              handleSelectionChange(component.component_id, {
                                component_id: component.component_id,
                                quantity: 1,
                                upcharge_price: component.upcharge_price || 0,
                              })
                            }
                          } else {
                            // For single-select, toggle selection
                            if (isSelected) {
                              handleSelectionChange(component.component_id, null)
                            } else {
                              handleSelectionChange(component.component_id, {
                                component_id: component.component_id,
                                quantity: 1,
                                upcharge_price: component.upcharge_price || 0,
                              })
                            }
                          }
                        }

                        return (
                          <TouchableOpacity
                            key={component.component_id}
                            onPress={handlePress}
                            className={`w-full p-4 rounded-xl border-2 flex-row items-center justify-between ${
                              isSelected ? "border-purple-600 bg-purple-50" : "border-gray-200 bg-white hover:border-purple-300 transition-colors"
                            }`}
                            accessibilityRole="button"
                            accessibilityLabel={`${component.name}${component.upcharge_price ? `, additional ${component.upcharge_price.toFixed(2)}` : ""}`}
                          >
                            <View className="flex-1 pr-4">
                              <Text className="text-lg font-medium text-gray-700">{component.name}</Text>
                              {component.upcharge_price && component.upcharge_price > 0 && (
                                <Text className="text-sm text-purple-600 mt-1">
                                  +${component.upcharge_price.toFixed(2)}
                                </Text>
                              )}
                            </View>

                            {isSelected && (
                              <View className="w-6 h-6 rounded-full bg-purple-600 flex items-center justify-center">
                                <MaterialIcons name="check" size={16} color="white" />
                              </View>
                            )}
                          </TouchableOpacity>
                        )
                    })}
                  </View>
                </View>
              )
            })}

              {/* Special Instructions */}
              <View className="mb-6">
                <Text className="text-xl font-semibold text-gray-700 mb-3">Special Instructions</Text>
                <TextInput
                  value={specialInstructions}
                  onChangeText={setSpecialInstructions}
                  placeholder="Any special requests or modifications..."
                  multiline
                  numberOfLines={3}
                  className="w-full p-4 border-2 border-gray-200 rounded-xl text-base text-gray-700 bg-white focus:ring-purple-500 focus:border-purple-500 transition"
                  textAlignVertical="top"
                  accessibilityLabel="Special instructions"
                />
              </View>

              {/* Validation Errors */}
              {!isValid && (
                <View className="mb-6 p-4 bg-red-50 rounded-xl border border-red-200">
                  <Text className="text-base font-semibold text-red-800 mb-2">Please complete your selections:</Text>
                  {selectedVariant?.rules.map((rule) => {
                    const ruleSelections = rule.components?.filter((component) => {
                      const selection = selections.get(component.component_id)
                      return selection && selection.quantity > 0
                    }) || []

                    const isRuleValid =
                      ruleSelections.length >= rule.min_selection && ruleSelections.length <= rule.max_selection

                    if (isRuleValid) return null

                    return (
                      <Text key={rule.rule_id} className="text-sm text-red-600">
                        • {rule.group_name}: Select {rule.min_selection === rule.max_selection ? rule.min_selection : `${rule.min_selection}-${rule.max_selection}`} option{rule.max_selection > 1 ? 's' : ''}
                      </Text>
                    )
                  })}
                </View>
              )}
          </ScrollView>

          {/* Footer */}
          <View className="px-6 py-4 border-t border-gray-200 bg-white shadow-md z-10">
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center gap-4">
                  <Text className="text-base font-medium text-gray-700">Quantity:</Text>
                  <View className="flex-row items-center gap-3">
                    <TouchableOpacity
                      onPress={() => setQuantity(Math.max(1, quantity - 1))}
                      className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                      accessibilityRole="button"
                      accessibilityLabel="Decrease quantity"
                    >
                      <MaterialIcons name="remove" size={20} color="#6b7280" />
                    </TouchableOpacity>

                    <Text className="text-lg font-semibold text-gray-800 min-w-[32px] text-center">{quantity}</Text>

                    <TouchableOpacity
                      onPress={() => setQuantity(quantity + 1)}
                      className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                      accessibilityRole="button"
                      accessibilityLabel="Increase quantity"
                    >
                      <MaterialIcons name="add" size={20} color="#6b7280" />
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setShowPriceBreakdown(true)}
                  className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
                  accessibilityRole="button"
                  accessibilityLabel="Show price breakdown"
                >
                  <Text className="text-xl font-bold text-purple-600">${(totalPrice * quantity).toFixed(2)}</Text>
                </TouchableOpacity>
              </View>

              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={onClose}
                  className="flex-1 py-4 rounded-xl border-2 border-gray-300 bg-white hover:bg-gray-50 transition-colors"
                  accessibilityRole="button"
                  accessibilityLabel="Cancel"
                >
                  <Text className="text-lg font-semibold text-gray-700 text-center">Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleAddToCart}
                  disabled={!isValid}
                  className={`flex-[2] py-4 rounded-xl ${(isValid) ? "bg-purple-600 hover:bg-purple-700" : "bg-gray-300"} transition-colors`}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${quantity} item${quantity > 1 ? "s" : ""} to cart for ${(totalPrice * quantity).toFixed(2)}`}
                >
                  <Text className={`text-lg font-bold text-center ${(isValid) ? "text-white" : "text-gray-500"}`}>
                    {`Add to Cart • ${(totalPrice * quantity).toFixed(2)}`}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

          {/* Loading Overlay */}
          {isLoading && (
            <View className="absolute inset-0 bg-white/80 items-center justify-center">
              <ActivityIndicator size="large" color="#7c3aed" />
              <Text className="text-lg text-gray-600 mt-4">Adding to cart...</Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Price Breakdown Modal */}
      <Modal
        visible={showPriceBreakdown}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowPriceBreakdown(false)}
      >
        <View className="flex-1 bg-white">
          <View className="px-6 py-4 border-b border-gray-200">
            <View className="flex-row items-center justify-between">
              <Text className="text-2xl font-semibold text-gray-800">Price Breakdown</Text>
              <TouchableOpacity
                onPress={() => setShowPriceBreakdown(false)}
                className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
                accessibilityRole="button"
                accessibilityLabel="Close price breakdown"
              >
                <Text className="text-gray-600 font-bold">×</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView className="flex-1 px-6 py-4">
            <View className="gap-4">
              {/* selectedVariant is removed as per edit hint */}
              {/* basePrice is now directly available */}
              {/* addOnsTotal is now directly available */}

              {Array.from(selections.entries()).map(([componentId, selection]) => {
                if (selection.quantity === 0) return null

                const componentName = componentNames.get(componentId) || "Unknown"
                const itemTotal = selection.upcharge_price * selection.quantity

                return (
                  <View
                    key={componentId}
                    className="flex-row justify-between items-center py-3 border-b border-gray-100"
                  >
                    <View className="flex-1">
                      <Text className="text-base text-gray-600">{componentName}</Text>
                      {selection.quantity > 1 && (
                        <Text className="text-sm text-gray-500">
                          ${selection.upcharge_price.toFixed(2)} × {selection.quantity}
                        </Text>
                      )}
                    </View>
                    <Text className="text-base font-medium text-gray-700">
                      {itemTotal > 0 ? `+${itemTotal.toFixed(2)}` : "Free"}
                    </Text>
                  </View>
                )
              })}
            </View>
          </ScrollView>

          <View className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <View className="flex-row justify-between items-center">
              <Text className="text-2xl font-bold text-gray-900">Total</Text>
              <Text className="text-2xl font-bold text-purple-600">${totalPrice.toFixed(2)}</Text>
            </View>
          </View>
        </View>
      </Modal>
    </>
  )
}