import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import { useRouter } from "expo-router";
import { PaymentScreen } from "./components/PaymentScreen";
import { ItemLevelPayment } from "./components/ItemLevelPayment";
import { usePaymentActions, PaymentItem } from "./store/slices/payment";

export default function PaymentPage() {
  const router = useRouter();
  const { startPayment, resetPayment } = usePaymentActions();
  const [showItemLevel, setShowItemLevel] = useState(false);

  // Mock order items for testing
  const mockItems: PaymentItem[] = [
    { id: "1", name: "Taco", price: 3.50, quantity: 2, total: 7.00 },
    { id: "2", name: "Burrito", price: 8.50, quantity: 1, total: 8.50 },
    { id: "3", name: "Drink", price: 2.00, quantity: 2, total: 4.00 },
  ];

  useEffect(() => {
    // Initialize payment with mock data
    startPayment(mockItems, "cash");
  }, []);

  const handlePaymentComplete = () => {
    Alert.alert("Payment Successful!", "Order has been completed.", [
      {
        text: "New Order",
        onPress: () => {
          resetPayment();
          router.back();
        },
      },
    ]);
  };

  const handleCancel = () => {
    resetPayment();
    router.back();
  };

  const togglePaymentMode = () => {
    setShowItemLevel(!showItemLevel);
  };

  if (showItemLevel) {
    return (
      <View className="flex-1 bg-gray-50">
        <ItemLevelPayment onComplete={handlePaymentComplete} />
        <TouchableOpacity className="bg-indigo-600 p-4 m-5 rounded-lg items-center" onPress={togglePaymentMode}>
          <Text className="text-white font-semibold">← Full Payment</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <PaymentScreen
        onPaymentComplete={handlePaymentComplete}
        onCancel={handleCancel}
      />

      <TouchableOpacity className="bg-indigo-600 p-4 m-5 rounded-lg items-center" onPress={togglePaymentMode}>
        <Text className="text-white font-semibold">Split by Items →</Text>
      </TouchableOpacity>
    </View>
  );
}