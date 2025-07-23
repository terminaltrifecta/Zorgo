import React, { useState } from "react";
import { View, Text, TouchableOpacity, Alert, ScrollView } from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { createPaymentParamsFromOrder } from "../utils/asyncUtils";
import {
  clearWorkingOrder,
  selectCartTotalPrice,
  selectCartTotalItems,
} from "../redux/slices/salesSlice";
import { processPayment, fetchConnectionToken } from "../utils/stripeTerminal";
import { useRouter } from "expo-router";
import { OrderItem } from "@zorgo/shared";

// Convert cart to backend API format
const convertCartToBackendFormat = (cartItems: OrderItem[]) => {
  return {
    items: cartItems.map((item) => ({
      item_id: item.base_item_id,
      item_name: item.item_name,
      quantity: item.quantity,
      base_price: item.base_price,
      comments: item.comments || "",
      components: item.components.map((comp) => ({
        component_id: comp.component_id,
        component_name: comp.component_name,
        quantity: comp.quantity,
        price: comp.total_price / comp.quantity, // unit price calculated from total
        quantity_servings: comp.quantity,
        price_per_serving_at_order: comp.total_price / comp.quantity,
        is_base_component: false,
        upcharge_price: comp.total_price,
      })),
    })),
  };
};

export default function PaymentScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const locationId = useAppSelector(
    (state) => state.restaurant.SelectedLocation?.location_id
  );
  const franchiseId = useAppSelector(
    (state) => state.restaurant.SelectedLocation?.franchise_id
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPrintOption, setShowPrintOption] = useState(false);
  const [completedOrderId, setCompletedOrderId] = useState<number | null>(null);

  // Use selectors for cart total price and items
  const orderTotal = useAppSelector(selectCartTotalPrice);
  const totalItems = useAppSelector(selectCartTotalItems);

  const handlePrintReceipt = async () => {
    if (!completedOrderId) return;

    try {
      const response = await fetch(`https://api.zorgotech.com/print-receipt`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          locationId: locationId,
          orderId: completedOrderId,
          is_supplier_order: false,
        }),
      });

      if (response.ok) {
        Alert.alert("Success", "Receipt sent to printer!");
      } else {
        Alert.alert("Error", "Failed to print receipt");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to print receipt");
      console.error("Print error:", error);
    }
  };

  const handleSimulatePayment = async () => {
    if (!workingOrder.items.length) {
      Alert.alert("Error", "No items in order");
      return;
    }

    if (!locationId || !franchiseId) {
      Alert.alert("Error", "Location or franchise not found");
      return;
    }

    setIsProcessing(true);
    try {
      const cart = convertCartToBackendFormat(workingOrder.items);

      const response = await fetch(
        `https://api.zorgotech.com/simulate-payment-success`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            cart,
            time: 20,
            locationId: locationId.toString(),
            franchiseId: franchiseId,
            customerInfo: {
              firstName: workingOrder.customer.first_name,
              lastName: workingOrder.customer.last_name,
              phone: workingOrder.customer.phone,
              email: workingOrder.customer.email,
            },
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        setCompletedOrderId(result.orderId);
        setShowPrintOption(true);

        Alert.alert(
          "Payment Successful!",
          `Order #${result.orderId} completed successfully!`,
          [
            {
              text: "Print Receipt",
              onPress: handlePrintReceipt,
            },
            {
              text: "Done",
              onPress: () => {
                dispatch(clearWorkingOrder());
                router.back();
              },
              style: "default",
            },
          ]
        );
      } else {
        const error = await response.json();
        Alert.alert("Payment Failed", error.error || "Unknown error occurred");
      }
    } catch (error) {
      Alert.alert("Error", `Payment failed: ${error}`);
      console.error("Payment error:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  return (
    <View className="flex-1 bg-gray-50 p-6">
      <Text className="text-2xl font-bold text-center mb-6">Payment</Text>

      {/* Order Summary */}
      <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
        <Text className="text-lg font-semibold mb-4">Order Summary</Text>

        <View className="space-y-2">
          <View className="flex-row justify-between">
            <Text className="text-gray-600">Customer:</Text>
            <Text className="font-medium">
              {workingOrder.customer?.first_name || "No name"}
            </Text>
          </View>

          <View className="flex-row justify-between">
            <Text className="text-gray-600">Phone:</Text>
            <Text className="font-medium">
              {workingOrder.customer?.phone || "No phone"}
            </Text>
          </View>

          <View className="flex-row justify-between">
            <Text className="text-gray-600">Items:</Text>
            <Text className="font-medium">{totalItems}</Text>
          </View>

          <View className="border-t border-gray-200 pt-2 mt-2">
            <View className="flex-row justify-between">
              <Text className="text-xl font-bold">Total:</Text>
              <Text className="text-xl font-bold text-purple-600">
                ${orderTotal.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* Item Details */}
        <ScrollView
          className="max-h-40 mt-4"
          showsVerticalScrollIndicator={false}
        >
          {workingOrder.items.map((item, index) => (
            <View key={index} className="border-t border-gray-100 pt-2 mt-2">
              <View className="flex-row justify-between items-start">
                <View className="flex-1">
                  <Text className="font-medium">
                    {item.quantity}x {item.item_name}
                  </Text>
                  {item.components.length > 0 && (
                    <Text className="text-sm text-gray-500 mt-1">
                      {item.components
                        .map((comp) => comp.component_name)
                        .join(", ")}
                    </Text>
                  )}
                  {item.comments && (
                    <Text className="text-sm text-gray-500 italic mt-1">
                      Note: {item.comments}
                    </Text>
                  )}
                </View>
                <Text className="font-medium">
                  $
                  {(
                    ((item.base_price +
                      item.components.reduce(
                        (sum, comp) => sum + comp.total_price,
                        0
                      )) *
                      item.quantity) /
                    100
                  ).toFixed(2)}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Spacer to push buttons to bottom */}
      <View className="flex-1" />

      {/* Simulate Payment Button */}
      <TouchableOpacity
        onPress={handleSimulatePayment}
        disabled={isProcessing}
        className={`p-4 rounded-lg mb-4 ${
          isProcessing ? "bg-gray-400" : "bg-purple-600"
        }`}
      >
        <Text className="text-white text-center text-lg font-bold">
          {isProcessing
            ? "Processing..."
            : `Simulate Payment - $${orderTotal.toFixed(2)}`}
        </Text>
      </TouchableOpacity>

      {/* Cancel Button */}
      <TouchableOpacity
        onPress={handleCancel}
        disabled={isProcessing}
        className="bg-gray-500 p-4 rounded-lg"
      >
        <Text className="text-white text-center text-lg">Cancel</Text>
      </TouchableOpacity>

      {/* Print Receipt Button (shown after successful payment) */}
      {showPrintOption && completedOrderId && (
        <TouchableOpacity
          onPress={handlePrintReceipt}
          className="bg-blue-600 p-4 rounded-lg mt-4"
        >
          <Text className="text-white text-center text-lg font-bold">
            Print Receipt
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
