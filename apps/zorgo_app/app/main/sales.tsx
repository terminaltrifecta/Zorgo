// src/screens/MenuScreen.tsx
"use client";
import React, { useState, useCallback, useEffect } from "react";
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
import { BaseItem, MenuItem, OrderItem, OrderComponent } from "../interfaces";
import {
  startBaseItemCustomization,
  clearItemCustomization,
  removeItemFromCart,
  setOrderName,
  setOrderPhone,
  selectCartTotalPrice,
  selectCartTotalItems,
} from "../redux/slices/salesSlice";
import {
  fetchBaseItems,
  fetchMenuItems,
  fetchCategories,
  fetchComponents,
} from "../redux/slices/restaurantSlice";
import POSItemCard from "../components/POSItemCard";
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

const CategorySection = ({
  category,
  items,
  onItemPress,
}: {
  category: string;
  items: BaseItem[];
  onItemPress: (item: BaseItem) => void;
}) => {
  const MAX_SINGLE_ROW = 6;

  if (items.length === 0) return null;

  return (
    <View className="mb-6 mt-3">
      <Text className="text-xl font-bold mb-3 px-4">{category}</Text>
      {items.length > MAX_SINGLE_ROW ? (
        <FlatList
          data={(() => {
            const pairs: { top: BaseItem; bottom?: BaseItem }[] = [];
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
          keyExtractor={(pair) => String(pair.top.base_item_id)}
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
          keyExtractor={(item) => String(item.base_item_id)}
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
  const { Categories, BaseItems, status: restaurantStatus } = state.restaurant;
  const { workingOrder, itemCustomization } = state.sales;
  const selectedLocation = state.restaurant.SelectedLocation;
  const cartItems = workingOrder.items;

  // Get franchise ID from selected location
  const franchiseId = selectedLocation?.franchise_id;

  // Get derived data from selectors
  const totalCartItems = useAppSelector(selectCartTotalItems);
  const totalCartPrice = useAppSelector(selectCartTotalPrice);

  // Fetch initial data if not already loaded
  useEffect(() => {
    if (franchiseId && restaurantStatus !== "succeeded") {
      dispatch(fetchBaseItems(franchiseId));
      dispatch(fetchCategories(franchiseId));
      dispatch(fetchComponents(franchiseId));
    }
  }, [dispatch, franchiseId, restaurantStatus]);

  // Item customization handlers
  const openItemModal = useCallback(
    (baseItem: BaseItem) => {
      dispatch(startBaseItemCustomization({ baseItem, mode: "add" }));
    },
    [dispatch]
  );

  const closeModal = useCallback(() => {
    dispatch(clearItemCustomization());
  }, [dispatch]);

  // Handle navigation to payment screen
  const handleCheckout = () => {
    if (cartItems.length === 0) {
      Alert.alert("Error", "Cannot checkout with an empty cart");
      return;
    }

    if (!workingOrder.customer?.first_name?.trim()) {
      Alert.alert("Error", "Please enter a customer name before checkout");
      return;
    }

    if (!workingOrder.customer?.phone?.trim()) {
      Alert.alert("Error", "Please enter a phone number before checkout");
      return;
    }

    // Navigate to payment screen
    router.push("/main/payment");
  };

  // Loading state
  if (restaurantStatus === "loading") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">Loading menu...</Text>
      </SafeAreaView>
    );
  }

  // Error state
  if (restaurantStatus === "failed") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center p-4">
        <Text className="text-xl text-red-600 text-center">
          Could not load menu data.
        </Text>
        <TouchableOpacity
          onPress={() => {
            if (franchiseId) {
              dispatch(fetchBaseItems(franchiseId));
              dispatch(fetchCategories(franchiseId));
              dispatch(fetchComponents(franchiseId));
            }
          }}
          className="bg-purple-500 p-3 rounded-lg mt-2"
        >
          <Text className="text-white font-semibold">Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Safety check - ensure data exists before rendering
  console.log("🔍 SALES DEBUG: BaseItems:", BaseItems?.length || 0, "Categories:", Categories?.length || 0);
  console.log("🔍 SALES DEBUG: RestaurantStatus:", restaurantStatus);
  console.log("🔍 SALES DEBUG: BaseItems type:", typeof BaseItems, "Categories type:", typeof Categories);
  console.log("🔍 SALES DEBUG: Full restaurant state:", JSON.stringify(state.restaurant, null, 2));
  
  if (!BaseItems || !Categories) {
    console.log("🔍 SALES DEBUG: BaseItems or Categories is null/undefined");
    console.log("🔍 SALES DEBUG: BaseItems:", BaseItems);
    console.log("🔍 SALES DEBUG: Categories:", Categories);
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">Loading menu data...</Text>
      </SafeAreaView>
    );
  }

  // More lenient check - allow empty arrays to pass through
  if (!Array.isArray(BaseItems) || !Array.isArray(Categories)) {
    console.log("🔍 SALES DEBUG: BaseItems or Categories is not an array");
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">Loading menu data...</Text>
      </SafeAreaView>
    );
  }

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
                const items = BaseItems.filter(
                  (item) => item.category_id === category.category_id
                );
                return (
                  <CategorySection
                    key={category.category_id}
                    category={category.name}
                    items={items}
                    onItemPress={openItemModal}
                  />
                );
              })}
            </ScrollView>
          </View>

          {/* Cart */}
          <View className="w-80 bg-white border-l border-gray-200">
            {/* Customer Name Input */}
            <View className="bg-white border-2 border-purple-500 rounded-xl shadow-sm m-4">
              <TextInput
                onChangeText={(text) => dispatch(setOrderName(text))}
                value={workingOrder.customer?.first_name || ""}
                placeholder="Customer First Name"
                placeholderTextColor="#a78bfa"
                className="w-full p-3 text-base text-purple-700"
              />
            </View>

            {/* Phone Number Input */}
            <View className="bg-white border-2 border-purple-500 rounded-xl shadow-sm mx-4 mb-4">
              <TextInput
                onChangeText={(text) => dispatch(setOrderPhone(text))}
                value={workingOrder.customer?.phone || ""}
                placeholder="Phone Number"
                placeholderTextColor="#a78bfa"
                className="w-full p-3 text-base text-purple-700"
                keyboardType="phone-pad"
              />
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
                  const componentsPrice = item.components.reduce(
                    (sum: number, component: any) =>
                      sum + (component.upcharge || 0) * (component.servings_per_item || 1),
                    0
                  );
                  const unitPrice = item.base_price + componentsPrice; // Already in dollars
                  const totalPrice = unitPrice * item.quantity;

                  return (
                    <TouchableOpacity
                      key={item.stagingOrderItemId}
                      className="bg-purple-50 p-3 mb-3 rounded-lg shadow border border-purple-200"
                    >
                      <View className="flex-row justify-between items-start">
                        <View className="flex-1 mr-2">
                          <Text className="text-base font-semibold text-purple-800">
                            {item.quantity}x {item.item_name}
                          </Text>
                          {item.components.length > 0 && (
                            <Text
                              className="text-xs text-purple-600 italic"
                              numberOfLines={3}
                            >
                              {item.components
                                .map(
                                  (component: any) =>
                                    `${component.servings_per_item}x ${component.component_name || 'Add-on'}${
                                      component.upcharge > 0
                                        ? ` (+$${component.upcharge.toFixed(2)})`
                                        : ""
                                    }`
                                )
                                .join(", ")}
                            </Text>
                          )}
                          <Text className="text-sm text-purple-700 mt-0.5 font-medium">
                            ${totalPrice.toFixed(2)}
                            {(item.quantity > 1 || componentsPrice > 0) &&
                              ` (@ $${unitPrice.toFixed(2)} each)`}
                          </Text>
                          {item.comments && (
                            <Text className="text-xs text-purple-600 mt-1 italic">
                              Note: {item.comments}
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          onPress={() =>
                            dispatch(
                              removeItemFromCart(item.stagingOrderItemId)
                            )
                          }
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
                  ${totalCartPrice.toFixed(2)}
                </Text>
              </View>
              <View className="flex-row justify-between mb-3">
                <Text className="text-lg font-semibold text-gray-900">
                  Total
                </Text>
                <Text className="text-lg font-semibold text-gray-900">
                  ${totalCartPrice.toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity
                className="bg-purple-600 rounded-lg p-3.5 mt-2 active:bg-purple-700"
                onPress={handleCheckout}
              >
                <Text className="text-white font-bold text-center text-base">
                  Charge ${totalCartPrice.toFixed(2)} ({totalCartItems}{" "}
                  {totalCartItems === 1 ? "item" : "items"})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </GestureHandlerRootView>

      {/* Item Customization Modal */}
      <ItemCustomizationModal
        visible={!!itemCustomization}
        onClose={closeModal}
      />

      <ExpoStatusBar style="light" backgroundColor="#6b21a8" />
    </SafeAreaView>
  );
};

export default MenuScreen;
