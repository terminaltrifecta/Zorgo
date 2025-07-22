"use client";

import React from "react";
import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  SafeAreaView,
  StatusBar,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import ItemModal from "../components/ItemModal";
import ConfirmationModal from "../components/ConfirmationModal";
import { formatPhoneDisplay } from "../lib/utils/formatters";
import { validateCustomer } from "../lib/utils/validators";

// Zustand Imports
import { useOrderStore } from "../store/useOrderStore";
import type { CartItemData, MenuItem } from "../interfaces";

export default function CheckoutPage() {
  const {
    items: cartItems,
    customer,
    itemModal,
    getTotalPrice,
    getTotalItems,
    getTax,
    getFinalTotal,
    removeItem,
    openItemModal,
    closeItemModal,
    clearCart,
  } = useOrderStore();

  const totalPrice = getTotalPrice();
  const totalItems = getTotalItems();
  const tax = getTax();
  const finalTotal = getFinalTotal();

  const [itemToDelete, setItemToDelete] = useState<number | null>(null);

  const handleEditItem = (item: CartItemData) => {
    const menuItem = {
      base_item_id: item.base_item_id,
      name: item.item_name,
      category_id: item.category_id,
      franchise_id: 0, // Placeholder, not critical for editing flow
      status_id: 1,
      variants: [
        {
          item_id: item.base_item_id, // Simplified for editing
          base_item_id: item.base_item_id,
          name: item.item_name,
          price: item.base_price / 100, // Convert cents to dollars for UI
          status_id: 1,
          image: item.image,
        },
      ],
      rules: [], // Rules are not needed for editing, builder handles components
    };

    openItemModal(menuItem, "edit", item.stagingOrderItemId);
  };

  const handleDeleteItem = (stagingOrderItemId: number) => {
    setItemToDelete(stagingOrderItemId);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      removeItem(itemToDelete);
      setItemToDelete(null);
    }
  };

  const handleCloseModal = () => {
    closeItemModal();
  };

  const isCustomerInfoValid = validateCustomer(customer);

  if (totalItems === 0) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3E8FF] items-center justify-center">
        <View className="bg-white p-8 rounded-xl border border-gray-200 items-center">
          <Text className="text-xl font-bold text-gray-700 mb-4">
            Your cart is empty.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            className="bg-purple-600 px-6 py-3 rounded-lg"
          >
            <Text className="text-white font-semibold text-lg">
              Back to Menu
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F3E8FF]">
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View className="flex-1 bg-white overflow-hidden border border-gray-200">
        <View className="bg-black p-6 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="mr-4">
            <Ionicons name="arrow-back" size={28} color="white" />
          </TouchableOpacity>
          <Text className="text-4xl font-bold text-white flex-1">Checkout</Text>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
          <View className="mb-6">
            <Text className="text-2xl font-bold text-gray-800 mb-2">
              Order Summary
            </Text>
            <Text className="text-gray-600">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </Text>
          </View>

          <View className="mb-8">
            {cartItems.map((item) => (
              <View
                key={item.stagingOrderItemId}
                className="bg-gray-50 rounded-xl p-4 mb-4 flex-row border border-gray-200"
              >
                <View className="w-20 h-20 rounded-lg overflow-hidden mr-4 border border-gray-200">
                  <Image
                    source={{
                      uri:
                        item.image?.[0] ||
                        `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.item_name)}`,
                    }}
                    className="w-full h-full opacity-80"
                    resizeMode="cover"
                  />
                </View>

                <View className="flex-1">
                  <View className="flex-row justify-between items-start mb-2">
                    <Text className="text-lg font-semibold text-gray-800 flex-1 mr-2">
                      {item.item_name}
                    </Text>
                    <Text className="text-lg font-bold text-purple-600">
                      $
                      {(
                        ((item.base_price +
                          item.components.reduce(
                            (sum, c) => sum + c.price * c.quantity,
                            0
                          )) /
                          100) *
                        item.quantity
                      ).toFixed(2)}
                    </Text>
                  </View>

                  <View className="flex-row justify-between items-center">
                    <Text className="text-sm text-gray-500">
                      Quantity: {item.quantity}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <TouchableOpacity
                        onPress={() => handleEditItem(item)}
                        className="w-10 h-10 bg-purple-100 rounded-full items-center justify-center"
                      >
                        <Ionicons name="pencil" size={20} color="#9333EA" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          handleDeleteItem(item.stagingOrderItemId)
                        }
                        className="w-10 h-10 bg-purple-100 rounded-full items-center justify-center"
                      >
                        <Ionicons name="trash" size={20} color="#9333EA" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {item.components.length > 0 && (
                    <View className="mt-2 pt-2 border-t border-gray-200">
                      {item.components.map((comp) => (
                        <View
                          key={comp.component_id}
                          className="flex-row justify-between items-center"
                        >
                          <Text className="text-sm text-gray-500">
                            + {comp.component_name} (x{comp.quantity})
                          </Text>
                          <Text className="text-sm text-gray-500">
                            ${(comp.price / 100).toFixed(2)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {item.comments && (
                    <View className="mt-2 pt-2 border-t border-gray-200">
                      <Text className="text-sm text-gray-600 font-semibold">
                        Notes:
                      </Text>
                      <Text className="text-sm text-gray-500">
                        {item.comments}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>

          <View className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
            <Text className="text-xl font-bold text-gray-800 mb-4">
              Order Total
            </Text>
            <View className="space-y-3">
              <View className="flex-row justify-between">
                <Text className="text-gray-600 text-lg">Subtotal</Text>
                <Text className="text-gray-800 text-lg font-medium">
                  ${totalPrice.toFixed(2)}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-gray-600 text-lg">Tax (6%)</Text>
                <Text className="text-gray-800 text-lg font-medium">
                  ${tax.toFixed(2)}
                </Text>
              </View>
              <View className="border-t border-gray-300 pt-3">
                <View className="flex-row justify-between">
                  <Text className="text-xl font-bold text-gray-800">Total</Text>
                  <Text className="text-2xl font-bold text-purple-600">
                    ${finalTotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {isCustomerInfoValid ? (
            <View className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
              <Text className="text-xl font-bold text-gray-800 mb-4">
                Customer Information
              </Text>
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-lg font-semibold text-gray-800">
                    {customer.first_name} {customer.last_name}
                  </Text>
                  <Text className="text-gray-600">
                    {formatPhoneDisplay(customer.phone_number)}
                  </Text>
                </View>
                <View className="w-10 h-10 bg-green-100 rounded-full items-center justify-center">
                  <Ionicons name="checkmark" size={20} color="#10B981" />
                </View>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View className="border-t border-gray-200 bg-white p-6">
          <View className="flex-row gap-4">
            <TouchableOpacity
              className="flex-1 border-2 border-gray-300 rounded-xl py-4 items-center"
              onPress={() => router.back()}
            >
              <Text className="text-lg font-semibold text-gray-700">
                Back to Menu
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-[2] rounded-xl py-4 items-center flex-row justify-center ${isCustomerInfoValid ? "bg-purple-600" : "bg-orange-500"}`}
              onPress={() => {
                if (!isCustomerInfoValid) {
                  Alert.alert(
                    "Guest Checkout",
                    "Proceeding as guest. Add your phone number for faster checkout next time.",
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
              <Ionicons name="card" size={24} color="white" />
              <Text className="text-white text-xl font-bold ml-3">
                {isCustomerInfoValid ? "Pay" : "Guest Pay"} $
                {finalTotal.toFixed(2)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <ItemModal visible={!!itemModal} onClose={handleCloseModal} />

        <ConfirmationModal
          visible={!!itemToDelete}
          title="Remove Item"
          message="Are you sure you want to remove this item from your order?"
          confirmText="Remove"
          onConfirm={confirmDelete}
          onCancel={() => setItemToDelete(null)}
        />
      </View>
    </SafeAreaView>
  );
}
