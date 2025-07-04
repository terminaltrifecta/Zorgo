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
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import ConfirmationModal from "../components/ConfirmationModal";
import { formatPhoneDisplay } from "../utils/phone";
import { validateCustomer } from "../utils/validation";

// Redux Imports
import { useAppSelector, useAppDispatch } from "../redux/store";
import {
  selectCartTotalPrice,
  selectCartTotalItems,
  clearWorkingOrder,
  removeItemFromOrder,
  updateItemQuantityInOrder,
  removeStagingItemFromOrder,
  startItemCustomization,
  clearItemCustomization,
} from "../redux/slices/salesSlice";
import type { OrderedItem } from "../interfaces"; // For typing cartItems locally

export default function CheckoutPage() {
  const dispatch = useAppDispatch();

  // Determine which cart format we are using
  const usingStaging = useAppSelector(
    (state) => state.sales.workingOrder.useStaging
  );

  // Legacy cart items
  const cartItemsLegacy = useAppSelector(
    (state) => state.sales.workingOrder.items
  );

  // Staging cart items
  const cartItemsStaging = useAppSelector(
    (state) => state.sales.workingOrder.stagingItems || []
  );

  // Helper: convert a staging item to a lightweight structure compatible with UI
  const convertStagingItem = (item: any): OrderedItem => {
    return {
      ordered_item_id: item.stagingOrderItemId,
      comments: item.comments || "",
      quantity: item.quantity,
      name: item.item_name,
      price: item.base_price / 100, // cents ➜ dollars for display
      base_item_id: item.base_item_id,
      category_id: 0,
      image: [],
      modifications: (item.components || []).map((c: any) => ({
        modification_id: c.component_id,
        modification: c.component_name,
        price: c.price, // already in cents
        category_id: 0,
        item_id: item.base_item_id,
      })),
    } as OrderedItem;
  };

  // Unified cart items array used for rendering
  const cartItems: OrderedItem[] = usingStaging
    ? cartItemsStaging.map(convertStagingItem)
    : cartItemsLegacy;

  // Get customer data from Redux
  const customer = useAppSelector((state) => state.sales.workingOrder.customer);

  // All useState hooks declared upfront
  const [showThankYou, setShowThankYou] = useState(false);
  const [orderNumber] = useState(() => Math.floor(Math.random() * 9000) + 1000);
  const [orderType, setOrderType] = useState("Dine In"); // 'Dine In' or 'Takeout'
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);

  // Modal state
  const { itemCustomization } = useAppSelector((state) => state.sales);

  const handleUpdateQuantity = (orderedItemId: number, newQuantity: number) => {
    if (newQuantity === 0) {
      dispatch(removeItemFromOrder(orderedItemId));
    } else {
      dispatch(
        updateItemQuantityInOrder({ orderedItemId, quantity: newQuantity })
      );
    }
  };

  const handleRemove = (orderedItemId: number) => {
    if (usingStaging) {
      dispatch(removeStagingItemFromOrder(orderedItemId));
    } else {
      dispatch(removeItemFromOrder(orderedItemId));
    }
  };

  // New handlers for edit/delete functionality
  const handleEditItem = (item: OrderedItem) => {
    // Create a minimal menu item data structure for editing (staging schema format)
    const menuItem = {
      base_item_id: item.base_item_id,
      franchise_id: 1, // Default value
      name: item.name,
      category_id: item.category_id,
      status_id: 1, // Default value
      variants: [
        {
          item_id: item.base_item_id, // Use base_item_id as fallback
          base_item_id: item.base_item_id,
          name: item.name,
          price: item.price,
          status_id: 1,
          image: item.image,
        },
      ],
      rules: [], // No rules for editing existing items
    };

    dispatch(
      startItemCustomization({
        menuItem,
        mode: "edit",
        existingOrderedItem: item,
      })
    );
  };

  const handleDeleteItem = (orderedItemId: number) => {
    setItemToDelete(orderedItemId);
    setConfirmDeleteVisible(true);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      dispatch(removeItemFromOrder(itemToDelete));
      setItemToDelete(null);
    }
    setConfirmDeleteVisible(false);
  };

  const closeModal = () => {
    dispatch(clearItemCustomization());
  };

  // Recalculate totals based on Redux state if not using selectors directly in JSX
  // Or, preferably, use selectors directly for these values if they are complex
  const totalPrice = useAppSelector(selectCartTotalPrice);
  const totalItems = useAppSelector(selectCartTotalItems);

  // Calculate derived values
  const tax = totalPrice * 0.06; // 6% tax - Recalculate based on totalPrice
  const finalTotal = totalPrice + tax; // Recalculate

  // Debug customer data
  console.log("🔍 Customer data in checkout:", customer);
  console.log("🔍 Customer validation:", {
    firstName: customer.first_name?.trim(),
    lastName: customer.last_name?.trim(),
    phone: customer.phone_number?.trim(),
    customerId: customer.customer_id,
  });

  const isCustomerInfoValid = validateCustomer(customer);

  const handlePayment = () => {
    if (!isCustomerInfoValid) {
      Alert.alert("Error", "Please fill in all customer information fields");
      return;
    }
    router.push("/main/payment");
  };

  const formatTime = () => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = () => {
    const now = new Date();
    return now.toLocaleDateString([], {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // If cart is empty, show message
  if (totalItems === 0) {
    return (
      <SafeAreaView className="flex-1">
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <View className="flex-1 bg-[#F3E8FF] items-center justify-center">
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
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1">
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View className="flex-1 bg-[#F3E8FF]">
        <View className="flex-1 bg-white overflow-hidden border border-gray-200">
          {/* Header */}
          <View className="bg-black p-6 flex-row items-center justify-between">
            <TouchableOpacity onPress={() => router.back()} className="mr-4">
              <Ionicons name="arrow-back" size={28} color="white" />
            </TouchableOpacity>
            <Text className="text-4xl font-bold text-white flex-1">
              Checkout
            </Text>
            <Text className="text-white text-lg">{formatTime()}</Text>
          </View>

          <ScrollView
            className="flex-1 p-6"
            showsVerticalScrollIndicator={false}
          >
            <View className="mb-6">
              <Text className="text-2xl font-bold text-gray-800 mb-2">
                Order Summary
              </Text>
              <Text className="text-gray-600">
                {totalItems} {totalItems === 1 ? "item" : "items"} •{" "}
                {formatDate()}
              </Text>
            </View>

            <View className="mb-8">
              {cartItems.map((item, index) => (
                <View
                  key={"od" + index}
                  className="bg-gray-50 rounded-xl p-4 mb-4 flex-row border border-gray-200"
                >
                  <View className="w-20 h-20 rounded-lg overflow-hidden mr-4 border border-gray-200">
                    <View className="bg-purple-500 flex-1">
                      <Image
                        source={{
                          uri:
                            item.image && item.image.length > 0
                              ? item.image[0]
                              : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.name)}`,
                        }}
                        className="w-full h-full opacity-80"
                        resizeMode="cover"
                      />
                    </View>
                  </View>

                  <View className="flex-1">
                    <View className="flex-row justify-between items-start mb-2">
                      <Text className="text-lg font-semibold text-gray-800 flex-1 mr-2">
                        {item.name}
                      </Text>
                      <Text className="text-lg font-bold text-purple-600">
                        {/* Calculate price for this specific item including its mods */}
                        $
                        {(
                          (item.price +
                            item.modifications.reduce(
                              (sum, mod) => sum + mod.price / 100,
                              0
                            )) *
                          item.quantity
                        ).toFixed(2)}
                      </Text>
                    </View>

                    <View className="flex-row justify-between items-center">
                      <View>
                        <Text className="text-gray-600">
                          ${item.price.toFixed(2)} each (base)
                        </Text>
                        <Text className="text-sm text-gray-500">
                          Quantity: {item.quantity}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <TouchableOpacity
                          onPress={() => handleEditItem(item)}
                          className="w-10 h-10 bg-purple-100 rounded-full items-center justify-center"
                        >
                          <Ionicons name="pencil" size={20} color="#9333EA" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteItem(item.ordered_item_id)}
                          className="w-10 h-10 bg-purple-100 rounded-full items-center justify-center"
                        >
                          <Ionicons name="trash" size={20} color="#9333EA" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    {/* Display modifications for the item */}
                    {item.modifications.length > 0 && (
                      <View className="mt-2 pt-2 border-t border-gray-200">
                        {item.modifications.map((mod, index) => (
                          <View
                            key={"mod-" + index}
                            className="flex-row justify-between items-center"
                          >
                            <Text className="text-sm text-gray-500">
                              + {mod.modification}
                            </Text>
                            <Text className="text-sm text-gray-500">
                              ${(mod.price / 100).toFixed(2)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {/* Display comments for the item */}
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
                    <Text className="text-xl font-bold text-gray-800">
                      Total
                    </Text>
                    <Text className="text-2xl font-bold text-purple-600">
                      ${finalTotal.toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Payment Method - Static for now */}
            <View className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
              <Text className="text-xl font-bold text-gray-800 mb-4">
                Payment Method
              </Text>
              <View className="flex-row items-center p-4 bg-white rounded-lg border-2 border-purple-200">
                <View className="w-12 h-12 bg-purple-100 rounded-lg justify-center items-center mr-4">
                  <Ionicons name="card" size={24} color="#9333EA" />
                </View>
                <View className="flex-1">
                  <Text className="text-lg font-semibold text-gray-800">
                    Credit/Debit Card
                  </Text>
                  <Text className="text-gray-600">
                    Tap, insert, or swipe your card
                  </Text>
                </View>
                <Ionicons name="checkmark-circle" size={24} color="#10B981" />
              </View>
            </View>

            {/* Order Type - Interactive */}
            <View className="bg-gray-50 rounded-xl p-6 mb-8 border border-gray-200">
              <Text className="text-xl font-bold text-gray-800 mb-4">
                Order Type
              </Text>
              <View className="flex-row gap-4">
                {/* Dine In Button */}
                <TouchableOpacity
                  onPress={() => setOrderType("Dine In")}
                  className={`flex-1 flex-row items-center p-4 rounded-lg border-2 ${
                    orderType === "Dine In"
                      ? "border-purple-600 bg-purple-50"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <View
                    className={`w-12 h-12 rounded-lg justify-center items-center mr-4 ${
                      orderType === "Dine In" ? "bg-purple-100" : "bg-gray-100"
                    }`}
                  >
                    <Ionicons
                      name="storefront"
                      size={24}
                      color={orderType === "Dine In" ? "#9333EA" : "#6B7280"}
                    />
                  </View>
                  <View>
                    <Text
                      className={`text-lg font-semibold ${
                        orderType === "Dine In"
                          ? "text-gray-800"
                          : "text-gray-700"
                      }`}
                    >
                      Dine In
                    </Text>
                    <Text className="text-gray-600">Order #{orderNumber}</Text>
                  </View>
                </TouchableOpacity>

                {/* Takeout Button */}
                <TouchableOpacity
                  onPress={() => setOrderType("Takeout")}
                  className={`flex-1 flex-row items-center p-4 rounded-lg border-2 ${
                    orderType === "Takeout"
                      ? "border-purple-600 bg-purple-50"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <View
                    className={`w-12 h-12 rounded-lg justify-center items-center mr-4 ${
                      orderType === "Takeout" ? "bg-purple-100" : "bg-gray-100"
                    }`}
                  >
                    <Ionicons
                      name="fast-food"
                      size={24}
                      color={orderType === "Takeout" ? "#9333EA" : "#6B7280"}
                    />
                  </View>
                  <View>
                    <Text
                      className={`text-lg font-semibold ${
                        orderType === "Takeout"
                          ? "text-gray-800"
                          : "text-gray-700"
                      }`}
                    >
                      Takeout
                    </Text>
                    <Text className="text-gray-600">For pickup</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* Customer Information (already collected) */}
            <View className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
              <Text className="text-xl font-bold text-gray-800 mb-4">
                Customer Information
              </Text>
              {isCustomerInfoValid ? (
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-lg font-semibold text-gray-800">
                      {customer.first_name && customer.last_name
                        ? `${customer.first_name.charAt(0).toUpperCase() + customer.first_name.slice(1)} ${customer.last_name.charAt(0).toUpperCase() + customer.last_name.slice(1)}`
                        : "Returning Customer"}
                    </Text>
                    <Text className="text-gray-600">
                      {customer.phone_number &&
                        formatPhoneDisplay(customer.phone_number)}
                    </Text>
                  </View>
                  <View className="w-10 h-10 bg-green-100 rounded-full items-center justify-center">
                    <Ionicons name="checkmark" size={20} color="#10B981" />
                  </View>
                </View>
              ) : (
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-lg font-semibold text-gray-800">
                      Guest Customer
                    </Text>
                    <Text className="text-gray-600">
                      Customer information not collected
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => router.replace("/main/phone-lookup")}
                    className="bg-purple-600 px-4 py-2 rounded-lg"
                  >
                    <Text className="text-white font-medium">Add Info</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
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
                className={`flex-[2] rounded-xl py-4 items-center flex-row justify-center ${
                  isCustomerInfoValid
                    ? "bg-purple-600 active:bg-purple-700"
                    : "bg-orange-500 active:bg-orange-600"
                }`}
                onPress={() => {
                  if (!isCustomerInfoValid) {
                    Alert.alert(
                      "Guest Checkout",
                      "Proceeding as guest customer. For faster checkout next time, add your phone number.",
                      [
                        {
                          text: "Add Info",
                          onPress: () => router.replace("/main/phone-lookup"),
                        },
                        {
                          text: "Continue as Guest",
                          onPress: () => router.push("/main/payment"),
                        },
                      ]
                    );
                  } else {
                    router.push("/main/payment");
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
        </View>

        {/* Item Customization Modal */}
        <ItemCustomizationModal
          visible={!!itemCustomization}
          onClose={closeModal}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmationModal
          visible={confirmDeleteVisible}
          title="Remove Item"
          message="Are you sure you want to remove this item from your order?"
          confirmText="Remove"
          cancelText="Keep Item"
          onConfirm={confirmDelete}
          onCancel={() => setConfirmDeleteVisible(false)}
          confirmButtonColor="bg-purple-600"
          iconName="trash"
          iconColor="#9333EA"
        />

        {/* Thank You Modal */}
        <Modal visible={showThankYou} animationType="fade" transparent={true}>
          <View className="flex-1 bg-black/70 justify-center items-center p-4">
            <View className="bg-white rounded-3xl p-8 w-full max-w-md items-center border border-gray-300">
              <View className="w-24 h-24 bg-green-100 rounded-full justify-center items-center mb-6">
                <View className="w-16 h-16 bg-green-500 rounded-full justify-center items-center">
                  <Ionicons name="checkmark" size={32} color="white" />
                </View>
              </View>
              <Text className="text-3xl font-bold text-gray-800 mb-2 text-center">
                Thank You!
              </Text>
              <Text className="text-lg text-gray-600 mb-6 text-center">
                Your order has been placed successfully
              </Text>
              <View className="bg-gray-50 rounded-xl p-6 w-full mb-6 border border-gray-200">
                <View className="items-center mb-4">
                  <Text className="text-2xl font-bold text-purple-600 mb-1">
                    Order #{orderNumber}
                  </Text>
                  <Text className="text-gray-600">{orderType}</Text>
                </View>
                <View className="border-t border-gray-200 pt-4">
                  <View className="flex-row justify-between mb-2">
                    <Text className="text-gray-600">Total Paid</Text>
                    <Text className="font-bold text-gray-800">
                      ${finalTotal.toFixed(2)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-gray-600">Estimated Time</Text>
                    <Text className="font-bold text-purple-600">
                      12-15 mins
                    </Text>
                  </View>
                </View>
              </View>
              <View className="bg-purple-50 rounded-xl p-4 w-full mb-6 border border-purple-100">
                <View className="flex-row items-center mb-2">
                  <Ionicons
                    name="information-circle"
                    size={20}
                    color="#9333EA"
                  />
                  <Text className="text-purple-800 font-semibold ml-2">
                    What's Next?
                  </Text>
                </View>
                <Text className="text-purple-700 text-sm leading-5">
                  {orderType === "Dine In"
                    ? "Please take a seat and we'll call your order number when ready. You can track your order on the display screen."
                    : "You will receive a notification when your order is ready for pickup. You can also track it on the display screen."}
                </Text>
              </View>
              <View className="flex-row items-center">
                <View className="w-2 h-2 bg-purple-600 rounded-full mr-2 animate-pulse" />
                <Text className="text-gray-500 text-sm">
                  Returning to menu...
                </Text>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}
