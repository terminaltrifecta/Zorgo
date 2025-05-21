"use client";

import { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { FlatList } from "react-native-gesture-handler";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { RootState } from "../redux/store";
import { CategoryData, OrderedItem, MenuItemData } from "../interfaces";
import { addItem, removeItem } from "../redux/slices/salesSlice";

// Menu Item Card Component
const MenuItemCard = ({
  item,
  onPress,
}: {
  item: MenuItemData;
  onPress: () => void;
}) => {
  return (
    <TouchableOpacity
      className="bg-white rounded-xl shadow-md mr-4 w-32 h-40 overflow-hidden"
      onPress={onPress}
    >
      <View className="h-20 bg-gray-200 flex items-center justify-center">
        <Text className="text-gray-500 text-xs">Image Placeholder</Text>
      </View>
      <View className="p-3">
        <Text className="font-bold text-sm">{item.name}</Text>
        <Text className="text-purple-600 font-bold mt-2">
          ${item.price.toFixed(2)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

// Category Section Component
const CategorySection = ({
  category,
  items,
}: {
  category: string;
  items: MenuItemData[];
}) => {
  const dispatch = useAppDispatch();

  const handleAddToCart = (menuItem: MenuItemData) => {
    // Convert MenuItemData to OrderedItem
    const orderedItem: OrderedItem = {
      ordered_item_id: Date.now(), // Generate a temporary ID
      item_id: menuItem.item_id || 0,
      name: menuItem.name,
      price: menuItem.price,
      quantity: 1,
      comments: null,
      modifications: [],
    };

    dispatch(addItem(orderedItem));
  };

  return (
    <View className="mb-6">
      <Text className="text-xl font-bold mb-3 px-4">{category}</Text>
      <FlatList
        data={items}
        renderItem={({ item }) => (
          <MenuItemCard item={item} onPress={() => handleAddToCart(item)} />
        )}
        keyExtractor={(item) => item.name.toString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        className="pb-2"
      />
    </View>
  );
};

// Main Menu Screen Component
const MenuScreen = () => {
  const dispatch = useAppDispatch();
  const categories = useAppSelector(
    (state: RootState) => state.restaurant.Categories,
  );
  const items = useAppSelector(
    (state: RootState) => state.restaurant.MenuItems,
  );

  const cart = useAppSelector((state: RootState) => state.sales.workingOrder);
  const ticketName = useAppSelector(
    (state: RootState) => state.sales.workingOrder.customer,
  );

  // Calculate cart totals
  const subtotal = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const total = subtotal; // You can add tax calculation here if needed

  // Calculate total number of items (counting quantities)
  const totalItemCount = cart.items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const handleDelete = (item: MenuItemData) => {
    dispatch(removeItem(item));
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
          {/* Main Content Area */}
          <View className="flex-1">
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              {categories.map((category) => {
                // only the items whose categoryId === category.id
                const filtered = items.filter(
                  (item) => item.category_id === category.category_id,
                );

                return (
                  <CategorySection
                    key={category.category_id}
                    category={category.name}
                    items={filtered}
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* Right Ticket Panel */}
          <View className="w-64 bg-white border-l border-gray-200">
            <View className="p-4 border-b border-gray-200">
              <TouchableOpacity className="bg-purple-100 rounded-lg p-3">
                <Text className="text-purple-700 font-bold text-center">
                  {ticketName.name}
                </Text>
                <Text className="text-gray-500 text-xs text-center mt-1">
                  Press to change name
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView className="flex-1 p-4">
              {cart.items.length === 0 ? (
                <Text className="text-gray-400 text-center mt-10">
                  No items added
                </Text>
              ) : (
                // Cart items display
                cart.items.map((item, index) => (
                  <View key={index} className="border-b border-gray-100 py-2">
                    <TouchableOpacity
                      onPress={() => handleDelete(item)}
                      className="flex-row justify-between"
                    >
                      <Text className="font-medium">
                        {item.quantity}x {item.name}
                      </Text>
                      <Text>${(item.price * item.quantity).toFixed(2)}</Text>
                    </TouchableOpacity>
                    {item.comments && (
                      <Text className="text-gray-500 text-xs mt-1">
                        Note: {item.comments}
                      </Text>
                    )}
                  </View>
                ))
              )}
            </ScrollView>

            <View className="p-4 border-t border-gray-200">
              <View className="flex-row justify-between mb-2">
                <Text className="font-medium">Subtotal</Text>
                <Text className="font-medium">${subtotal.toFixed(2)}</Text>
              </View>
              <View className="flex-row justify-between mb-2">
                <Text className="font-medium">Total</Text>
                <Text className="font-bold">${total.toFixed(2)}</Text>
              </View>
              <TouchableOpacity className="bg-purple-600 rounded-lg p-3 mt-3">
                <Text className="text-white font-bold text-center">
                  Charge ${total.toFixed(2)} ({totalItemCount}{" "}
                  {totalItemCount === 1 ? "item" : "items"})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>

      <ExpoStatusBar style="auto" />
    </SafeAreaView>
  );
};

export default MenuScreen;
