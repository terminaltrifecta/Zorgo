"use client";

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  SafeAreaView,
  StatusBar,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Animated, { Layout, FadeIn, FadeOut } from "react-native-reanimated";

import ItemModal from "../components/ItemModal";
import ConfirmationModal from "../components/ConfirmationModal";
import { formatPhoneDisplay, formatCurrency } from "../lib/utils/formatters";
import { validateCustomer } from "../lib/utils/validators";

// Zustand Imports
import { useOrderStore } from "../store/useOrderStore";
import { useAppStore } from "../store/useAppStore";
import type { OrderItem } from "../interfaces";

const AnimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

export default function CheckoutPage() {
  const router = useRouter();
  const {
    order,
    updateItem,
    removeItem,
    clearCart,
    getTotalPrice,
    getTotalItems,
    getTax,
    getFinalTotal,
    setOrderType,
  } = useOrderStore();

  const { rules: allRules, menuItems: allMenuItems } = useAppStore();
  const { items: cartItems, customer } = order;

  const [itemToEdit, setItemToEdit] = useState<OrderItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  const handleQuantityChange = (item: OrderItem, delta: number) => {
    const newQuantity = item.quantity + delta;
    if (newQuantity <= 0) {
      setItemToDelete(item.cart_item_id);
    } else {
      updateItem({ ...item, quantity: newQuantity });
    }
  };

  const handleEditItem = (item: OrderItem) => {
    console.log(
      "[CHECKOUT] handleEditItem called with:",
      JSON.stringify(item, null, 2)
    );
    console.log(
      "[CHECKOUT] item.itemId specifically:",
      item.item_id,
      "type:",
      typeof item.item_id
    );
    console.log("[CHECKOUT] All fields on item:", Object.keys(item));
    setItemToEdit(item);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      removeItem(itemToDelete);
      setItemToDelete(null);
    }
  };

  const handleCloseModal = () => {
    setItemToEdit(null);
  };

  const handleUpdateItem = (updatedItem: OrderItem) => {
    updateItem(updatedItem);
    setItemToEdit(null);
  };

  // Calculate individual item pricing breakdown
  const getItemPriceBreakdown = (item: OrderItem) => {
    const basePrice = item.price || 0;
    let upchargeTotal = 0;

    // Calculate upcharges from components
    if (item.components) {
      upchargeTotal = item.components.reduce((sum, component) => {
        return (
          sum +
          (component.price_per_serving / 100) * component.servings_per_item
        );
      }, 0);
    }

    return {
      basePrice,
      upchargeTotal,
      totalPerItem: basePrice + upchargeTotal,
      totalForQuantity: (basePrice + upchargeTotal) * item.quantity,
    };
  };

  const isCustomerInfoValid =
    customer && customer.customer_id && customer.customer_id > 0;
  const totalItems = getTotalItems();

  return (
    <>
      <SafeAreaView className="flex-1 bg-gray-50">
        <StatusBar barStyle="dark-content" />
        <View className="p-6 bg-white border-b border-gray-200 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2">
            <Ionicons name="arrow-back" size={28} color="#1F2937" />
          </TouchableOpacity>
          <Text className="text-4xl font-black text-purple-600">Zorgo</Text>
          <View className="w-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        >
          {totalItems === 0 ? (
            // Empty cart state
            <View className="flex-1 items-center justify-center py-16">
              <Ionicons name="cart-outline" size={80} color="#9CA3AF" />
              <Text className="text-xl font-bold text-gray-600 mt-4 mb-2">
                Your cart is empty
              </Text>
              <TouchableOpacity
                onPress={() => router.back()}
                className="bg-purple-600 px-6 py-3 rounded-lg shadow-lg mt-4"
              >
                <Text className="text-white text-base font-semibold">
                  Return to Menu
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              {cartItems.map((item) => {
                const priceBreakdown = getItemPriceBreakdown(item);

                return (
                  <View
                    key={item.cart_item_id}
                    className="bg-white rounded-2xl shadow-sm p-4 mb-4 border border-gray-100"
                  >
                    <View className="flex-row items-start justify-between">
                      <View className="flex-row flex-1">
                        <View className="w-20 h-20 rounded-xl mr-4 overflow-hidden">
                          <LinearGradient
                            colors={["#F3F4F6", "#E5E7EB", "#D1D5DB"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            className="flex-1 items-center justify-center"
                          >
                            <Ionicons name="camera" size={20} color="#9CA3AF" />
                            <Image
                              source={{
                                uri: `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(
                                  item.name || "Item"
                                )}`,
                              }}
                              className="absolute inset-0 w-full h-full opacity-90"
                              resizeMode="cover"
                              onError={() => {
                                // Image failed to load, keep showing placeholder
                              }}
                            />
                          </LinearGradient>
                        </View>
                        <View className="flex-1">
                          <Text className="text-lg font-bold text-gray-800 mb-1">
                            {item.name || "Item Name Missing"}
                          </Text>
                          <Text className="text-base font-semibold text-purple-600 mb-2">
                            {formatCurrency(priceBreakdown.basePrice)}
                          </Text>

                          {/* Components/Rules Selected */}
                          {item.components && item.components.length > 0 && (
                            <View className="mb-2">
                              {item.components.map((comp, index) => (
                                <View
                                  key={`${comp.component_id}-${index}`}
                                  className="flex-row items-center"
                                >
                                  <Text className="text-sm text-gray-500">
                                    -{" "}
                                    {comp.name ||
                                      `Component ${comp.component_id}`}
                                  </Text>
                                  {comp.price_per_serving > 0 && (
                                    <Text className="text-sm text-purple-600 font-medium ml-1">
                                      (+
                                      {formatCurrency(
                                        (comp.price_per_serving / 100) *
                                          comp.servings_per_item
                                      )}
                                      )
                                    </Text>
                                  )}
                                </View>
                              ))}
                            </View>
                          )}

                          {/* Notes */}
                          {item.notes && (
                            <View className="mt-2">
                              <Text className="text-sm font-semibold text-gray-600">
                                Notes:
                              </Text>
                              <Text className="text-sm text-gray-500">
                                {item.notes}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {/* Action buttons on the right */}
                      <View className="flex-col items-end justify-start ml-4 space-y-6">
                        <View className="flex-row items-center gap-2">
                          <TouchableOpacity
                            onPress={() => handleQuantityChange(item, -1)}
                            className="w-8 h-8 bg-gray-100 rounded-full items-center justify-center"
                          >
                            <Text className="text-xl font-bold text-gray-600">
                              -
                            </Text>
                          </TouchableOpacity>
                          <Text className="text-lg font-bold text-gray-800 w-8 text-center">
                            {item.quantity}
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleQuantityChange(item, 1)}
                            className="w-8 h-8 bg-gray-100 rounded-full items-center justify-center"
                          >
                            <Text className="text-xl font-bold text-gray-600">
                              +
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <View className="flex-row space-x-4 mt-1">
                          <TouchableOpacity
                            onPress={() => handleEditItem(item)}
                            className="flex-row items-center space-x-1 p-2 bg-gray-100 rounded-lg"
                          >
                            <Ionicons name="pencil" size={16} color="#4B5563" />
                            <Text className="text-sm font-medium text-gray-600">
                              Modify
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setItemToDelete(item.cart_item_id)}
                            className="flex-row items-center space-x-1 p-2 bg-red-100 rounded-lg"
                          >
                            <Ionicons name="trash" size={16} color="#EF4444" />
                            <Text className="text-sm font-medium text-red-600">
                              Remove
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-800 mb-4">
              Order Summary
            </Text>
            <View className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100 space-y-3">
              <View className="flex-row justify-between items-center">
                <Text className="text-lg text-gray-600">Subtotal</Text>
                <Text className="text-lg font-semibold text-gray-800">
                  {formatCurrency(getTotalPrice())}
                </Text>
              </View>
              <View className="flex-row justify-between items-center">
                <Text className="text-lg text-gray-600">Tax (6%)</Text>
                <Text className="text-lg font-semibold text-gray-800">
                  {formatCurrency(getTax())}
                </Text>
              </View>
              <View className="border-t border-gray-200 mt-3 pt-3 flex-row justify-between items-center">
                <Text className="text-xl font-bold text-gray-800">Total</Text>
                <Text className="text-2xl font-bold text-purple-600">
                  {formatCurrency(getFinalTotal())}
                </Text>
              </View>
            </View>
          </View>

          {isCustomerInfoValid ? (
            <View className="mt-8">
              <Text className="text-2xl font-bold text-gray-800 mb-4">
                Customer Information
              </Text>
              <View className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100 flex-row justify-between items-center">
                <View>
                  <Text className="text-lg font-semibold text-gray-800">
                    {customer.first_name && customer.last_name
                      ? `${customer.first_name} ${customer.last_name}`
                      : customer.first_name || customer.last_name || "Guest"}
                  </Text>
                  <Text className="text-gray-600 mt-1">
                    {formatPhoneDisplay(customer.phone)}
                  </Text>
                  {customer.email && (
                    <Text className="text-gray-600 mt-1">{customer.email}</Text>
                  )}
                </View>
                <Ionicons
                  name="person-circle-outline"
                  size={32}
                  color="#10B981"
                />
              </View>
            </View>
          ) : (
            <View className="mt-8">
              <Text className="text-2xl font-bold text-gray-800 mb-4">
                Customer Information
              </Text>
              <View className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100 flex-row justify-between items-center">
                <View>
                  <Text className="text-lg font-semibold text-gray-600">
                    Guest Customer
                  </Text>
                  <Text className="text-gray-500 mt-1">
                    No customer information available
                  </Text>
                </View>
                <Ionicons
                  name="person-circle-outline"
                  size={32}
                  color="#9CA3AF"
                />
              </View>
            </View>
          )}

          {/* Order Type Selection */}
          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-800 mb-4">
              Order Type
            </Text>
            <View className="flex-row gap-4">
              <TouchableOpacity
                onPress={() => setOrderType(1)}
                className={`flex-1 p-6 rounded-2xl border-2 items-center ${
                  order.type_id === 1
                    ? "bg-purple-50 border-purple-600"
                    : "bg-white border-gray-200"
                }`}
              >
                <Ionicons
                  name="restaurant"
                  size={32}
                  color={order.type_id === 1 ? "#7C3AED" : "#6B7280"}
                />
                <Text
                  className={`text-lg font-semibold mt-2 ${
                    order.type_id === 1 ? "text-purple-600" : "text-gray-600"
                  }`}
                >
                  Dine In
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setOrderType(2)}
                className={`flex-1 p-6 rounded-2xl border-2 items-center ${
                  order.type_id === 2
                    ? "bg-purple-50 border-purple-600"
                    : "bg-white border-gray-200"
                }`}
              >
                <Ionicons
                  name="bag"
                  size={32}
                  color={order.type_id === 2 ? "#7C3AED" : "#6B7280"}
                />
                <Text
                  className={`text-lg font-semibold mt-2 ${
                    order.type_id === 2 ? "text-purple-600" : "text-gray-600"
                  }`}
                >
                  Carry Out
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        <View className="absolute bottom-0 left-0 right-0 p-6 bg-white border-t border-gray-200">
          <TouchableOpacity
            className={`w-full rounded-2xl py-5 flex-row items-center justify-center shadow-lg ${
              totalItems === 0 || order.type_id === 0
                ? "bg-gray-300"
                : "bg-purple-600"
            }`}
            disabled={totalItems === 0 || order.type_id === 0}
            onPress={() => {
              if (totalItems === 0) return;

              if (order.type_id === 0) {
                Alert.alert(
                  "Order Type Required",
                  "Please select either Dine In or Carry Out to continue.",
                  [{ text: "OK" }]
                );
                return;
              }

              if (!isCustomerInfoValid) {
                Alert.alert(
                  "Guest Checkout",
                  "Add your phone number for a faster experience next time.",
                  [
                    {
                      text: "Add Info",
                      onPress: () => router.replace("/pages/phoneLookup"),
                    },
                    {
                      text: "Continue as Guest",
                      onPress: () => router.push("/pages/payment"),
                    },
                  ]
                );
              } else {
                router.push("/pages/payment");
              }
            }}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color={
                totalItems === 0 || order.type_id === 0 ? "#6B7280" : "white"
              }
            />
            <Text
              className={`text-xl font-bold ml-3 ${
                totalItems === 0 || order.type_id === 0
                  ? "text-gray-600"
                  : "text-white"
              }`}
            >
              {totalItems === 0
                ? "Add items to continue"
                : order.type_id === 0
                  ? "Select order type to continue"
                  : isCustomerInfoValid
                    ? "Proceed to Payment"
                    : "Continue as Guest"}{" "}
              - {formatCurrency(getFinalTotal())}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ItemModal
        visible={!!itemToEdit}
        onClose={handleCloseModal}
        menuItem={(() => {
          if (!itemToEdit) return undefined;

          console.log("[CHECKOUT] ===========================================");
          console.log("[CHECKOUT] DEBUGGING EDIT ITEM MODAL");
          console.log(
            "[CHECKOUT] Edit item:",
            JSON.stringify(itemToEdit, null, 2)
          );
          console.log(
            "[CHECKOUT] Edit item.itemId:",
            itemToEdit.item_id,
            "type:",
            typeof itemToEdit.item_id
          );

          // Find the base item that contains this item variant
          const baseItem = allMenuItems.find((base) =>
            base.items?.some(
              (item) => Number(item.item_id) === Number(itemToEdit.item_id)
            )
          );

          console.log("[CHECKOUT] Found base item:", baseItem);

          if (!baseItem) {
            console.log(
              "[CHECKOUT] ERROR: Could not find base item for itemId:",
              itemToEdit.item_id
            );
            console.log(
              "[CHECKOUT] Available menu items:",
              allMenuItems.map((item) => ({
                base_item_id: item.base_item_id,
                name: item.name,
                items: item.items?.map((i) => ({
                  item_id: i.item_id,
                  name: i.name,
                })),
              }))
            );
            return undefined;
          }

          return baseItem;
        })()}
        mode="edit"
        existingItem={itemToEdit || undefined}
        onUpdateItem={handleUpdateItem}
      />

      <ConfirmationModal
        visible={!!itemToDelete}
        title="Remove Item"
        message="Are you sure you want to remove this item from your order?"
        confirmText="Remove"
        onConfirm={confirmDelete}
        onCancel={() => setItemToDelete(null)}
      />
    </>
  );
}
