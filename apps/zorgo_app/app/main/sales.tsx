// src/screens/MenuScreen.tsx
"use client";
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView, FlatList } from "react-native-gesture-handler";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { RootState } from "../redux/store";
import {
  MenuItemData,
  OrderedItem,
  Modification,
  ModificationData,
} from "../interfaces";
import {
  addItem,
  removeItem,
  selectOrderReadiness,
  startItemCustomization,
  clearItemCustomization,
} from "../redux/slices/salesSlice";
import POSItemCard from "../components/POSItemCard";
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import CustomerInfoForm from "../components/CustomerInfoForm";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

const CategorySection = ({
  category,
  items,
  onItemPress,
}: {
  category: string;
  items: MenuItemData[];
  onItemPress: (item: MenuItemData) => void;
}) => {
  const MAX_SINGLE_ROW = 6;

  if (items.length === 0) return null;

  return (
    <View className="mb-6 mt-3">
      <Text className="text-xl font-bold mb-3 px-4">{category}</Text>
      {items.length > MAX_SINGLE_ROW ? (
        <FlatList
          data={(() => {
            const pairs: { top: MenuItemData; bottom?: MenuItemData }[] = [];
            for (let i = 0; i < items.length; i += 2) {
              pairs.push({ top: items[i], bottom: items[i + 1] });
            }
            return pairs;
          })()}
          renderItem={({ item: pair }) => (
            <View>
              <POSItemCard
                item={pair.top}
                onPress={() => onItemPress(pair.top)}
              />
              {pair.bottom && (
                <View className="mt-4">
                  <POSItemCard
                    item={pair.bottom}
                    onPress={() => onItemPress(pair.bottom!)}
                  />
                </View>
              )}
            </View>
          )}
          keyExtractor={(pair) => String(pair.top.item_id)}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        />
      ) : (
        <FlatList
          data={items}
          renderItem={({ item }) => (
            <POSItemCard item={item} onPress={() => onItemPress(item)} />
          )}
          keyExtractor={(item) => String(item.item_id)}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        />
      )}
    </View>
  );
};

const MenuScreen = () => {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const state = useAppSelector((state: RootState) => state);
  const { Categories, MenuItems } = state.restaurant;
  const { workingOrder } = state.sales;
  const cartItems = workingOrder.items;

  const [modalVisible, setModalVisible] = useState(false);
  const [modalItem, setModalItem] = useState<MenuItemData | null>(null);
  const [editingItem, setEditingItem] = useState<OrderedItem | null>(null);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [availableMods, setAvailableMods] = useState<Modification[]>([]);

  // Fixed: Convert MenuItemData to OrderedItem structure for new items
  const openModalForNew = useCallback((menuItem: MenuItemData) => {
    setModalItem(menuItem);
    setEditingItem(null);
    setModalMode("add");
    setAvailableMods([]);
    setModalVisible(true);
  }, []);

  const modifications = useAppSelector(
    (state: RootState) => state.restaurant.Modifications
  );

  /*
  function to take in an orderedItem, and return the available modifications by comparing the orderedItem's category property, and checking if it is equal to the category property of each modification, and returns those modifications upon being true:

  */
  const getAvailableMods = useCallback(
    (item: MenuItemData | OrderedItem) => {
      // For MenuItemData, use category_id; for OrderedItem, find the original menu item
      let categoryId: number;
      if ("category_id" in item) {
        categoryId = item.category_id;
      } else {
        // For OrderedItem, find the original menu item to get category_id
        const menuItem = MenuItems.find((m) => m.item_id === item.item_id);
        categoryId = menuItem?.category_id || 0;
      }

      // Filter modifications by category_id (ModificationData has category_id)
      const availableMods = modifications.filter(
        (mod: ModificationData) => mod.category_id === categoryId
      );
      return availableMods;
    },
    [modifications, MenuItems]
  );

  const openModalForEdit = useCallback(
    (orderedItem: OrderedItem) => {
      const menuItem = MenuItems.find((m) => m.item_id === orderedItem.item_id);
      if (!menuItem)
        return Alert.alert("Error", "Original menu item not found.");
      setModalItem(menuItem);
      setEditingItem(orderedItem);
      setModalMode("edit");
      setAvailableMods([]);
      setModalVisible(true);
    },
    [MenuItems]
  );

  const closeModal = useCallback(() => {
    setModalVisible(false);
    setTimeout(() => {
      setModalItem(null);
      setEditingItem(null);
      setAvailableMods([]);
    }, 100);
  }, []);

  const subtotal = cartItems.reduce((sum, item) => {
    const modPrice = (item.modifications || []).reduce(
      (modSum, mod) => modSum + mod.price,
      0
    );
    return sum + (item.price + modPrice) * item.quantity;
  }, 0);

  const totalItemCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  // Handle navigation to payment screen
  const orderReadiness = useAppSelector(selectOrderReadiness);

  const handleCheckout = () => {
    if (cartItems.length === 0) {
      Alert.alert("Error", "Cannot checkout with an empty cart");
      return;
    }

    if (!orderReadiness.hasCustomerInfo) {
      Alert.alert(
        "Error",
        "Please complete all customer information before checkout"
      );
      return;
    }

    // Navigate to payment screen
    router.push("/main/payment");
  };

  return (
    <SafeAreaView
      className="flex-1 bg-gray-50"
      edges={["bottom", "left", "right"]}
    >
      <Text className="bg-purple-600 text-white font-bold text-3xl text-center p-8">
        Menu
      </Text>

      <GestureHandlerRootView className="flex-1">
        <View className="flex-row flex-1">
          {/* Menu Items */}
          <View className="flex-1">
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              {Categories.map((category) => {
                const items = MenuItems.filter(
                  (item) =>
                    item.category_id === category.category_id &&
                    item.item_id !== undefined
                );
                return (
                  <CategorySection
                    key={category.category_id}
                    category={category.name}
                    items={items}
                    onItemPress={openModalForNew}
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* Cart */}
          <View className="w-80 bg-white border-l border-gray-200">
            {/* Customer Information Form */}
            <View className="m-4">
              <CustomerInfoForm />
            </View>

            <View className="h-px bg-purple-200 mx-4" />

            {/* Cart Items */}
            <ScrollView
              className="flex-1"
              contentContainerStyle={
                cartItems.length === 0
                  ? { flexGrow: 1, padding: 16 }
                  : { padding: 16 }
              }
            >
              {cartItems.length === 0 ? (
                <View className="flex-1 justify-center items-center">
                  <Ionicons
                    name="cart-outline"
                    size={48}
                    className="text-gray-300 mb-3"
                  />
                  <Text className="text-gray-500 text-lg">
                    Your cart is empty
                  </Text>
                </View>
              ) : (
                cartItems.map((item) => {
                  const modPrice = (item.modifications || []).reduce(
                    (sum, mod) => sum + mod.price,
                    0
                  );
                  const unitPrice = item.price + modPrice;
                  const totalPrice = unitPrice * item.quantity;

                  return (
                    <TouchableOpacity
                      key={item.ordered_item_id}
                      onPress={() => openModalForEdit(item)}
                      className="bg-purple-50 p-3 mb-3 rounded-lg shadow border border-purple-200"
                    >
                      <View className="flex-row justify-between items-start">
                        <View className="flex-1 mr-2">
                          <Text className="text-base font-semibold text-purple-800">
                            {item.quantity}x {item.name}
                          </Text>
                          {item.modifications &&
                            item.modifications.length > 0 && (
                              <Text
                                className="text-xs text-purple-600 italic"
                                numberOfLines={2}
                              >
                                {item.modifications
                                  .map((m) => m.modification)
                                  .join(", ")}
                              </Text>
                            )}
                          <Text className="text-sm text-purple-700 mt-0.5 font-medium">
                            ${totalPrice.toFixed(2)}
                            {(item.quantity > 1 || modPrice > 0) &&
                              ` (@ $${unitPrice.toFixed(2)} each)`}
                          </Text>
                          {item.comments && (
                            <Text className="text-xs text-purple-600 mt-1 italic">
                              Note: {item.comments}
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          onPress={() => dispatch(removeItem(item))}
                          className="p-1"
                        >
                          <Ionicons
                            name="trash-outline"
                            size={22}
                            className="text-red-500"
                          />
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Cart Total */}
            <View className="p-4 border-t border-gray-200">
              <View className="flex-row justify-between mb-2">
                <Text className="text-base text-gray-700">Subtotal</Text>
                <Text className="text-base text-gray-700">
                  ${subtotal.toFixed(2)}
                </Text>
              </View>
              <View className="flex-row justify-between mb-3">
                <Text className="text-lg font-semibold text-gray-900">
                  Total
                </Text>
                <Text className="text-lg font-semibold text-gray-900">
                  ${subtotal.toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity
                className="bg-purple-600 rounded-lg p-3.5 mt-2 active:bg-purple-700"
                onPress={handleCheckout}
              >
                <Text className="text-white font-bold text-center text-base">
                  Charge ${subtotal.toFixed(2)} ({totalItemCount}{" "}
                  {totalItemCount === 1 ? "item" : "items"})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>

      {/* Modal */}
      {modalItem && (
        <ItemCustomizationModal
          visible={modalVisible}
          onClose={closeModal}
          menuItem={modalItem}
          existingOrderedItem={editingItem ?? undefined}
          mode={modalMode}
          availableModifications={getAvailableMods(modalItem)}
        />
      )}

      <ExpoStatusBar style="light" backgroundColor="#6b21a8" />
    </SafeAreaView>
  );
};

export default MenuScreen;
