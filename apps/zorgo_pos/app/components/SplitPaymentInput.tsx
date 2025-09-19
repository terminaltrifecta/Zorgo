import React from "react";
import { View, Text, TextInput } from "react-native";

interface SplitPaymentInputProps {
  total: number;
  cashAmount: string;
  onCashAmountChange: (value: string) => void;
}

export const SplitPaymentInput: React.FC<SplitPaymentInputProps> = ({
  total,
  cashAmount,
  onCashAmountChange,
}) => {
  const cash = parseFloat(cashAmount) || 0;
  const card = Math.max(0, total - cash);

  return (
    <View className="bg-white p-4 rounded-lg mb-5">
      <Text className="text-base font-semibold mb-4">Split Payment</Text>

      <View className="mb-4">
        <Text className="text-sm font-medium mb-2 text-gray-700">Cash Amount:</Text>
        <TextInput
          className="border border-gray-300 rounded-md p-3 text-base"
          value={cashAmount}
          onChangeText={onCashAmountChange}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
      </View>

      <View className="border-t border-gray-200 pt-4">
        <View className="flex-row justify-between mb-2">
          <Text className="text-sm text-gray-600">Cash:</Text>
          <Text className="text-sm font-medium">${cash.toFixed(2)}</Text>
        </View>
        <View className="flex-row justify-between mb-2">
          <Text className="text-sm text-gray-600">Card:</Text>
          <Text className="text-sm font-medium">${card.toFixed(2)}</Text>
        </View>
        <View className="flex-row justify-between border-t border-gray-200 pt-2 mt-2">
          <Text className="text-base font-semibold">Total:</Text>
          <Text className="text-base font-semibold text-green-600">${total.toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );
};