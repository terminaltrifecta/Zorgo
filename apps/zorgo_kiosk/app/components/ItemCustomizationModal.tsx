import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppDispatch, useAppSelector } from "../redux/store";
import {
  clearItemCustomization,
  incrementCustomizationQuantity,
  decrementCustomizationQuantity,
  setCustomizationComments,
  toggleCustomizationMod,
  saveItemCustomization,
  saveRuleBasedCartItem,
  selectCustomizationTotal,
} from "../redux/slices/salesSlice";
import type {
  Modification,
  CartItemData,
  ComponentSelection,
} from "../interfaces";
import RuleBasedItemBuilder from "./RuleBasedItemBuilder";
import { hasCustomizationRules } from "../services/stagingMenuService";

interface ItemCustomizationModalProps {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void; // Optional callback for additional handling after save
}

export default function ItemCustomizationModal({
  visible,
  onClose,
  onSave,
}: ItemCustomizationModalProps) {
  const dispatch = useAppDispatch();

  const { itemCustomization } = useAppSelector((state) => state.sales);
  const allModificationsFromState = useAppSelector(
    (state) => state.restaurant.Modifications
  );
  const currentCustomizationTotal = useAppSelector(selectCustomizationTotal);

  const handleSaveItemCustomization = () => {
    if (itemCustomization) {
      dispatch(
        saveItemCustomization({ allModifications: allModificationsFromState })
      );
      if (onSave) {
        onSave();
      }
    }
  };

  const handleToggleModification = (modId: number) => {
    dispatch(toggleCustomizationMod(modId));
  };

  const handleClose = () => {
    dispatch(clearItemCustomization());
    onClose();
  };

  const handleRuleBasedItemBuilt = (cartItem: CartItemData) => {
    dispatch(saveRuleBasedCartItem(cartItem));
    if (onSave) {
      onSave();
    }
    onClose();
  };

  if (!itemCustomization || !itemCustomization.menuItem) {
    return null;
  }

  // Check if this item has staging rules - if so, use the rule-based builder
  const hasRules = hasCustomizationRules(itemCustomization.menuItem);

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View className="w-screen h-screen bg-black/50 justify-center items-center">
        {hasRules ? (
          <View className="bg-white rounded-xl m-4 flex-1 max-h-[95%] w-[95%] max-w-4xl">
            <RuleBasedItemBuilder
              menuItem={itemCustomization.menuItem}
              initialQuantity={itemCustomization.quantity}
              initialComments={itemCustomization.comments}
              initialComponents={[]} // TODO: Handle editing existing items
              onItemBuilt={handleRuleBasedItemBuilt}
              onCancel={handleClose}
            />
          </View>
        ) : (
          <View className="bg-white rounded-xl m-28">
            <ScrollView
              className="p-6 flex-1"
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              bounces={false}
            >
              <View className="flex-row justify-between items-start mb-6">
                <View>
                  <Text className="text-2xl font-bold text-gray-800 mb-1">
                    {itemCustomization.menuItem.name}
                  </Text>
                  <Text className="text-xl text-purple-600 font-semibold">
                    ${(itemCustomization.menuItem.variants[0]?.price || 0).toFixed(2)}
                  </Text>
                </View>
                <TouchableOpacity onPress={handleClose} className="p-1">
                  <Ionicons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <View className="aspect-video rounded-xl overflow-hidden mb-6 border border-gray-200">
                <View className="bg-purple-500 w-full">
                  <Image
                    source={{
                      uri:
                        itemCustomization.menuItem.variants[0]?.image &&
                        itemCustomization.menuItem.variants[0].image.length > 0
                          ? itemCustomization.menuItem.variants[0].image[0]
                          : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(
                              itemCustomization.menuItem.name
                            )}`,
                    }}
                    className="w-full h-full opacity-80"
                    resizeMode="cover"
                  />
                </View>
              </View>

              <View className="mb-6">
                <Text className="text-lg font-semibold text-gray-700 mb-3">
                  Quantity
                </Text>
                <View className="flex-row items-center gap-4">
                  <TouchableOpacity
                    className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
                    onPress={() => dispatch(decrementCustomizationQuantity())}
                  >
                    <Text className="text-xl font-semibold text-purple-600">
                      -
                    </Text>
                  </TouchableOpacity>

                  <Text className="text-2xl font-bold text-gray-800 min-w-[48px] text-center">
                    {itemCustomization.quantity}
                  </Text>
                  <TouchableOpacity
                    className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
                    onPress={() => dispatch(incrementCustomizationQuantity())}
                  >
                    <Text className="text-xl font-semibold text-purple-600">
                      +
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View className="mb-6">
                <Text className="text-lg font-semibold text-gray-700 mb-3">
                  Modifications
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {allModificationsFromState
                    .filter((mod: Modification) => {
                      // Show a modification if it is:
                      // 1. Explicitly tied to any variant of this item (mod.item_id === variant.item_id)
                      // 2. OR belongs to the same category as the item (mod.category_id === category_id)
                      // If neither field exists, skip the modification.

                      const sameItem =
                        mod.item_id !== undefined &&
                        itemCustomization.menuItem.variants.some(variant => variant.item_id === mod.item_id);
                      const sameCategory =
                        mod.category_id !== undefined &&
                        mod.category_id ===
                          itemCustomization.menuItem.category_id;

                      return sameItem || sameCategory;
                    })
                    .map((mod: Modification) => (
                      <TouchableOpacity
                        key={mod.modification_id}
                        className="flex-row items-center w-[48%] mb-2"
                        onPress={() =>
                          handleToggleModification(mod.modification_id)
                        }
                      >
                        <View
                          className={`w-5 h-5 rounded border-2 mr-3 justify-center items-center ${
                            itemCustomization.selectedModIds.includes(
                              mod.modification_id
                            )
                              ? "bg-purple-600 border-purple-600"
                              : "border-gray-300"
                          }`}
                        >
                          {itemCustomization.selectedModIds.includes(
                            mod.modification_id
                          ) && (
                            <Ionicons
                              name="checkmark"
                              size={16}
                              color="white"
                            />
                          )}
                        </View>
                        <Text className="text-gray-700 flex-1">
                          {mod.modification} (+$
                          {(mod.price / 100).toFixed(2)})
                        </Text>
                      </TouchableOpacity>
                    ))}
                </View>
              </View>

              <View className="mb-6">
                <Text className="text-lg font-semibold text-gray-700 mb-3">
                  Special Instructions
                </Text>
                <TextInput
                  className="border border-gray-300 rounded-lg p-3 text-base min-h-[80px] bg-white"
                  value={itemCustomization.comments}
                  onChangeText={(text) =>
                    dispatch(setCustomizationComments(text))
                  }
                  placeholder="Any special requests or modifications..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>
            </ScrollView>

            <View className="px-6 py-2 border-t border-gray-200">
              <View className="flex-row gap-4">
                <TouchableOpacity
                  className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
                  onPress={handleClose}
                >
                  <Text className="text-lg text-gray-700">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className="flex-1 bg-purple-600 rounded-lg py-3 items-center active:bg-purple-700"
                  onPress={handleSaveItemCustomization}
                >
                  <Text className="text-lg font-semibold text-white">
                    {itemCustomization.mode === "add"
                      ? "Add to Cart"
                      : "Update Item"}{" "}
                    - ${currentCustomizationTotal.toFixed(2)}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
