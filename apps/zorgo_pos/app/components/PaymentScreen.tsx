import React, { useState } from "react";
import { View, Text, TouchableOpacity, Alert, TextInput } from "react-native";
import { usePaymentStore, usePaymentActions, usePaymentTotals, usePaymentStatus } from "@/app/store/slices/payment";
import { PaymentMethodSelector } from "./PaymentMethodSelector";
import { SplitPaymentInput } from "./SplitPaymentInput";

interface PaymentScreenProps {
  onPaymentComplete: () => void;
  onCancel: () => void;
}

export const PaymentScreen: React.FC<PaymentScreenProps> = ({ onPaymentComplete, onCancel }) => {
  const { subtotal, tax, total } = usePaymentTotals();
  const { isProcessing, paymentMethod, error } = usePaymentStatus();
  const { processCashPayment, processCardPayment, processSplitPayment, clearError } = usePaymentActions();

  const [cashReceived, setCashReceived] = useState("");
  const [splitCash, setSplitCash] = useState("");

  const handlePayment = async () => {
    clearError();

    try {
      switch (paymentMethod) {
        case "cash":
          const cash = parseFloat(cashReceived);
          if (isNaN(cash) || cash < total) {
            Alert.alert("Error", "Please enter valid cash amount");
            return;
          }
          await processCashPayment(cash);
          break;

        case "card":
          await processCardPayment();
          break;

        case "split":
          const cashAmount = parseFloat(splitCash);
          const cardAmount = total - cashAmount;
          if (isNaN(cashAmount) || cashAmount < 0 || cardAmount < 0) {
            Alert.alert("Error", "Please enter valid split amounts");
            return;
          }
          await processSplitPayment(cashAmount, cardAmount);
          break;

        default:
          Alert.alert("Error", "Please select a payment method");
          return;
      }

      onPaymentComplete();
    } catch (err) {
      console.error("Payment error:", err);
    }
  };

  return (
    <View className="flex-1 p-5 bg-gray-50">
      <Text className="text-2xl font-bold text-center mb-5">Payment</Text>

      {/* Order Total */}
      <View className="bg-white p-4 rounded-lg mb-5">
        <View className="flex-row justify-between mb-1">
          <Text>Subtotal:</Text>
          <Text>${subtotal.toFixed(2)}</Text>
        </View>
        <View className="flex-row justify-between mb-1">
          <Text>Tax:</Text>
          <Text>${tax.toFixed(2)}</Text>
        </View>
        <View className="flex-row justify-between border-t border-gray-300 pt-1 mt-1">
          <Text className="text-lg font-bold">Total:</Text>
          <Text className="text-lg font-bold">${total.toFixed(2)}</Text>
        </View>
      </View>

      {/* Payment Method Selection */}
      <PaymentMethodSelector />

      {/* Payment-specific inputs */}
      {paymentMethod === "cash" && (
        <View className="bg-white p-4 rounded-lg mb-5">
          <Text className="text-base font-semibold mb-2">Cash Received:</Text>
          <TextInput
            className="border border-gray-300 rounded-md p-3 text-base"
            value={cashReceived}
            onChangeText={setCashReceived}
            placeholder="Enter amount"
            keyboardType="decimal-pad"
          />
        </View>
      )}

      {paymentMethod === "split" && (
        <SplitPaymentInput
          total={total}
          cashAmount={splitCash}
          onCashAmountChange={setSplitCash}
        />
      )}

      {/* Error Display */}
      {error && (
        <View className="bg-red-50 p-3 rounded-md mb-5">
          <Text className="text-red-600 text-sm text-center">{error}</Text>
        </View>
      )}

      {/* Action Buttons */}
      <View className="flex-row gap-4">
        <TouchableOpacity
          className="flex-1 p-4 rounded-lg bg-gray-500 items-center"
          onPress={onCancel}
          disabled={isProcessing}
        >
          <Text className="text-white text-base font-semibold">Cancel</Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`flex-1 p-4 rounded-lg items-center ${isProcessing ? 'bg-gray-400' : 'bg-green-600'}`}
          onPress={handlePayment}
          disabled={isProcessing}
        >
          <Text className="text-white text-base font-semibold">
            {isProcessing ? "Processing..." : `Pay $${total.toFixed(2)}`}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};