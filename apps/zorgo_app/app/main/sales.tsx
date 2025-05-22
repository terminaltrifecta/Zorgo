"use client";

import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { FlatList } from "react-native-gesture-handler";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { RootState } from "../redux/store";
import { CategoryData, OrderedItem, MenuItemData } from "../interfaces";
import { addItem, removeItem, setOrderName } from "../redux/slices/salesSlice";
import POSItemCard from "../components/POSItemCard";
import { Ionicons } from "@expo/vector-icons";

// Updated CategorySection Component
const CategorySection = ({
  category,
  items,
}: {
  category: string;
  items: MenuItemData[];
}) => {
  const dispatch = useAppDispatch();

  const handleAddToCart = (menuItem: MenuItemData) => {
    const orderedItem: OrderedItem = {
      ordered_item_id: Date.now(),
      item_id: menuItem.item_id || 0,
      name: menuItem.name,
      price: menuItem.price,
      quantity: 1,
      comments: null,
      modifications: [],
    };
    dispatch(addItem(orderedItem));
  };

  const MAX_ITEMS_SINGLE_ROW_DISPLAY = 6;

  return (
    <View className="mb-6 mt-3"> 
      <Text className="text-xl font-bold mb-3 px-4">{category}</Text>
      {items.length > MAX_ITEMS_SINGLE_ROW_DISPLAY ? (
        <FlatList
          data={(() => {
            const pairedItems: { top: MenuItemData; bottom?: MenuItemData }[] = [];
            for (let i = 0; i < items.length; i += 2) {
              pairedItems.push({
                top: items[i],
                bottom: items[i + 1], 
              });
            }
            return pairedItems;
          })()}
          renderItem={({ item: pair }) => (
            <View> 
              <POSItemCard item={pair.top} onPress={() => handleAddToCart(pair.top)} />
              {pair.bottom && ( 
                <View className="mt-4"> 
                  <POSItemCard item={pair.bottom} onPress={() => handleAddToCart(pair.bottom)} />
                </View>
              )}
            </View>
          )}
          keyExtractor={(pair) => pair.top.item_id.toString()} // Use the ID of the top item in the pair as key
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }} // Padding for scroll area edges and shadow room
        />
      ) : (
        // Single-row display for <= 6 items
        <FlatList
          data={items}
          renderItem={({ item }) => (
            <POSItemCard item={item} onPress={() => handleAddToCart(item)} />
          )}
          keyExtractor={(item) => `${item.item_id}-${item.name}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        />
      )}
    </View>
  );
};

// Main Menu Screen Component 
const MenuScreen = () => {
  const dispatch = useAppDispatch();
  const categories = useAppSelector(
    (state: RootState) => state.restaurant.Categories
  );
  const menuItems = useAppSelector(
    (state: RootState) => state.restaurant.MenuItems
  );
  const cart = useAppSelector((state: RootState) => state.sales.workingOrder);
  const ticketName = useAppSelector(
    (state: RootState) => state.sales.workingOrder.customer
  );

  const subtotal = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const total = subtotal;
  const totalItemCount = cart.items.reduce(
    (sum, item) => sum + item.quantity,
    0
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
          <View className="flex-1">
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              {categories.map((category) => {
                const filteredItems = menuItems.filter(
                  (item) => item.category_id === category.category_id
                );
                return (
                  <CategorySection
                    key={category.category_id}
                    category={category.name}
                    items={filteredItems}
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* Right Ticket Panel (No changes here) */}
          <View className="w-80 bg-white border-l border-gray-200">
            <View className="bg-white border-2 border-purple-500 rounded-xl shadow-sm m-4">
              <TextInput
                onChange={(e) => dispatch(setOrderName(e.nativeEvent.text))}
                value={ticketName.name}
                placeholder="Order Name or Customer"
                placeholderTextColor="#a78bfa"
                className="w-full p-3 text-base text-purple-700"
              />
            </View>

            <View className="h-px bg-purple-200 mx-4" />

            <ScrollView
              className="flex-1"
              contentContainerStyle={cart.items.length === 0 ? { flexGrow: 1, padding: 16 } : { padding: 16 }}
            >
              {cart.items.length === 0 ? (
                <View className="flex-1 justify-center items-center">
                  <Ionicons name="cart-outline" size={48} className="text-gray-300 mb-3" />
                  <Text className="text-gray-500 text-lg">Your cart is empty</Text>
                  <Text className="text-gray-400 text-sm mt-1">Add items from the menu!</Text>
                </View>
              ) : (
                cart.items.map((item) => (
                  <View
                    key={item.ordered_item_id}
                    className="bg-purple-50 p-3 mb-3 rounded-lg shadow border border-purple-200"
                  >
                    <View className="flex-row justify-between items-start">
                      <View className="flex-1 mr-2">
                        <Text className="text-base font-semibold text-purple-800 mb-1">
                          {item.name}
                        </Text>
                        <Text className="text-sm text-purple-700">
                          {item.quantity} {item.quantity === 1 ? "item" : "items"} &bull; ${item.price.toFixed(2)} each
                        </Text>
                        <Text className="text-sm text-purple-700 mt-0.5 font-medium">
                          Total: ${(item.price * item.quantity).toFixed(2)}
                        </Text>
                        {item.comments && (
                          <Text className="text-xs text-purple-600 mt-2 italic">
                            Note: {item.comments}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDelete(item)}
                        className="p-1 -mr-1 -mt-1"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={24}
                          className="text-purple-600"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View className="p-4 border-t border-gray-200">
              <View className="flex-row justify-between mb-2">
                <Text className="text-base text-gray-700">Subtotal</Text>
                <Text className="text-base text-gray-700">${subtotal.toFixed(2)}</Text>
              </View>
              <View className="flex-row justify-between mb-3">
                <Text className="text-lg font-semibold text-gray-900">Total</Text>
                <Text className="text-lg font-semibold text-gray-900">${total.toFixed(2)}</Text>
              </View>
              <TouchableOpacity className="bg-purple-600 rounded-lg p-3.5 mt-2 active:bg-purple-700">
                <Text className="text-white font-bold text-center text-base">
                  Charge ${total.toFixed(2)} ({totalItemCount}{" "}
                  {totalItemCount === 1 ? "item" : "items"})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>

      <ExpoStatusBar style="light" backgroundColor="#6b21a8" />
    </SafeAreaView>
  );
};

export default MenuScreen;