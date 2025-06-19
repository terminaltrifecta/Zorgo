// src/components/ItemCustomizationModal.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppDispatch, useAppSelector } from "../redux/store";
import { RootState } from "../redux/store";
import { MenuItemData, OrderedItem, Modification } from "../interfaces";
import {
  startItemCustomization,
  clearItemCustomization,
  setCustomizationQuantity,
  incrementCustomizationQuantity,
  decrementCustomizationQuantity,
  setCustomizationComments,
  toggleCustomizationMod,
  saveItemCustomization,
  selectCustomizationTotal,
} from "../redux/slices/salesSlice";

interface ItemCustomizationModalProps {
  visible: boolean;
  onClose: () => void;
  menuItem?: MenuItemData | OrderedItem;
  existingOrderedItem?: OrderedItem;
  mode: "add" | "edit";
  availableModifications: Modification[];
}

const ItemCustomizationModal: React.FC<ItemCustomizationModalProps> = ({
  visible,
  onClose,
  menuItem,
  existingOrderedItem,
  mode,
  availableModifications,
}) => {
  const dispatch = useAppDispatch();
  const [isInitializing, setIsInitializing] = useState(true);

  const categories = useAppSelector(
    (state: RootState) => state.restaurant.Categories
  );

  // Get customization state from Redux
  const itemCustomization = useAppSelector(
    (state: RootState) => state.sales.itemCustomization
  );

  // Get total price from selector
  const totalPrice = useAppSelector(selectCustomizationTotal);

  // Initialize customization when modal opens
  useEffect(() => {
    let mounted = true;

    const initializeCustomization = async () => {
      if (visible && menuItem) {
        setIsInitializing(true);
        try {
          await dispatch(
            startItemCustomization({
              menuItem: menuItem as MenuItemData,
              mode,
              existingOrderedItem,
            })
          ).unwrap();
        } catch (error) {
          console.error("Failed to initialize customization:", error);
        }
        if (mounted) {
          setIsInitializing(false);
        }
      }
    };

    initializeCustomization();

    return () => {
      mounted = false;
    };
  }, [visible, menuItem, mode, existingOrderedItem, dispatch]);

  // Clear customization when modal closes
  useEffect(() => {
    if (!visible) {
      dispatch(clearItemCustomization());
      setIsInitializing(true);
    }
  }, [visible, dispatch]);

  // Show loading state while initializing
  if (isInitializing && visible) {
    return (
      <Modal visible={visible} transparent onRequestClose={onClose}>
        <View className="flex-1 bg-black/50 justify-center items-center">
          <View className="bg-white rounded-xl p-8">
            <ActivityIndicator size="large" color="#8b5cf6" />
          </View>
        </View>
      </Modal>
    );
  }

  // Don't render if not visible or no customization state
  if (!visible || !itemCustomization) return null;

  const modsByCategory = availableModifications.reduce(
    (acc, mod) => {
      const catId = mod.category_id || 0;
      if (!acc[catId]) {
        const category = categories.find((cat) => cat.category_id === catId);
        acc[catId] = {
          name: category?.name || "Additional Options",
          mods: [],
        };
      }
      acc[catId].mods.push(mod);
      return acc;
    },
    {} as Record<number, { name: string; mods: Modification[] }>
  );

  const handleSave = () => {
    dispatch(saveItemCustomization({ modifications: availableModifications }));
    onClose();
  };

  const handleClose = () => {
    dispatch(clearItemCustomization());
    onClose();
  };

  return (
    <Modal visible={visible} transparent onRequestClose={handleClose}>
      <View className="flex-1 bg-black/50 justify-center items-center p-4">
        <TouchableOpacity
          className="bg-white rounded-xl w-full max-w-lg max-h-[80%] overflow-hidden"
          activeOpacity={1}
        >
          {/* Header */}
          <View className="bg-purple-600 px-4 py-3 flex-row items-center justify-between">
            <Text className="text-white text-lg font-bold flex-1 text-center">
              {mode === "add" ? "Add Item" : "Edit Item"}
            </Text>
            <TouchableOpacity
              onPress={handleClose}
              className="absolute right-4"
            >
              <Ionicons name="close" size={24} color="white" />
            </TouchableOpacity>
          </View>

          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            {/* Item Info & Quantity */}
            <View className="p-4 border-b border-gray-200">
              <Text className="text-xl font-bold text-gray-800 mb-2">
                {itemCustomization.menuItem.name}
              </Text>
              <Text className="text-lg text-purple-600 font-semibold mb-4">
                Base: ${itemCustomization.menuItem.price.toFixed(2)}
              </Text>

              <View className="flex-row items-center justify-between">
                <Text className="text-lg font-semibold text-gray-800">
                  Quantity
                </Text>
                <View className="flex-row items-center">
                  <TouchableOpacity
                    onPress={() => dispatch(decrementCustomizationQuantity())}
                    className="bg-purple-100 rounded-full w-10 h-10 items-center justify-center"
                  >
                    <Ionicons name="remove" size={20} color="#8b5cf6" />
                  </TouchableOpacity>
                  <Text className="text-xl font-bold text-gray-800 mx-4">
                    {itemCustomization.quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() => dispatch(incrementCustomizationQuantity())}
                    className="bg-purple-100 rounded-full w-10 h-10 items-center justify-center"
                  >
                    <Ionicons name="add" size={20} color="#8b5cf6" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Comments */}
            <View className="p-4 border-b border-gray-200">
              <Text className="text-lg font-semibold text-gray-800 mb-3">
                Special Instructions
              </Text>
              <TextInput
                value={itemCustomization.comments}
                onChangeText={(text) =>
                  dispatch(setCustomizationComments(text))
                }
                placeholder="Add special instructions..."
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={2}
                className="border border-gray-300 rounded-lg p-3 text-base text-gray-800"
                style={{ textAlignVertical: "top" }}
              />
            </View>

            {/* Modifications */}
            {Object.keys(modsByCategory).length > 0 ? (
              Object.entries(modsByCategory).map(
                ([categoryId, categoryData]) => (
                  <View
                    key={categoryId}
                    className="p-4 border-b border-gray-200"
                  >
                    <Text className="text-lg font-semibold text-gray-800 mb-3">
                      {categoryData.name}
                    </Text>
                    {categoryData.mods.map((mod) => {
                      const isSelected =
                        itemCustomization.selectedModIds.includes(
                          mod.modification_id
                        );
                      return (
                        <TouchableOpacity
                          key={mod.modification_id}
                          onPress={() =>
                            dispatch(
                              toggleCustomizationMod(mod.modification_id)
                            )
                          }
                          className={`flex-row items-center justify-between p-3 rounded-lg mb-2 ${
                            isSelected
                              ? "bg-purple-100 border border-purple-300"
                              : "bg-gray-50"
                          }`}
                        >
                          <View className="flex-row items-center flex-1">
                            <View
                              className={`w-5 h-5 rounded border-2 mr-3 items-center justify-center ${
                                isSelected
                                  ? "border-purple-600 bg-purple-600"
                                  : "border-gray-400"
                              }`}
                            >
                              {isSelected && (
                                <Ionicons
                                  name="checkmark"
                                  size={12}
                                  color="white"
                                />
                              )}
                            </View>
                            <Text
                              className={`text-base ${isSelected ? "text-purple-800 font-medium" : "text-gray-800"}`}
                            >
                              {mod.modification}
                            </Text>
                          </View>
                          {mod.price !== 0 && (
                            <Text
                              className={`text-base font-semibold ${mod.price > 0 ? "text-green-600" : "text-red-600"}`}
                            >
                              {mod.price > 0 ? "+" : ""}$
                              {(mod.price / 100).toFixed(2)}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )
              )
            ) : (
              <View className="p-4">
                <Text className="text-gray-500 text-center">
                  No modifications available
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View className="p-4 border-t border-gray-200">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-semibold text-gray-800">
                Total:
              </Text>
              <Text className="text-2xl font-bold text-purple-600">
                ${totalPrice.toFixed(2)}
              </Text>
            </View>
            <View className="flex-row space-x-3">
              <TouchableOpacity
                onPress={handleClose}
                className="flex-1 bg-gray-200 rounded-lg p-3"
              >
                <Text className="text-center text-gray-800 font-semibold">
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                className="flex-1 bg-purple-600 rounded-lg p-3"
              >
                <Text className="text-center text-white font-bold">
                  {mode === "add" ? "Add to Cart" : "Update Item"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

export default ItemCustomizationModal;
