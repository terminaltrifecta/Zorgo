import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { usePaymentStore } from "@/app/store/slices/payment";

export const PaymentMethodSelector: React.FC = () => {
  const paymentMethod = usePaymentStore((state) => state.paymentMethod);
  const setPaymentMethod = usePaymentStore((state) => state.setPaymentMethod);

  const methods = [
    { id: "cash" as const, label: "Cash", icon: "💵" },
    { id: "card" as const, label: "Card", icon: "💳" },
    { id: "split" as const, label: "Split", icon: "🔄" },
  ];

  return (
    <View className="bg-white p-4 rounded-lg mb-5">
      <Text className="text-base font-semibold mb-4">Payment Method</Text>
      <View className="flex-row gap-3">
        {methods.map((method) => (
          <TouchableOpacity
            key={method.id}
            className={`flex-1 p-4 rounded-lg border-2 items-center ${
              paymentMethod === method.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 bg-gray-50'
            }`}
            onPress={() => setPaymentMethod(method.id)}
          >
            <Text className="text-2xl mb-1">{method.icon}</Text>
            <Text
              className={`text-sm font-medium ${
                paymentMethod === method.id
                  ? 'text-blue-600 font-semibold'
                  : 'text-gray-500'
              }`}
            >
              {method.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};