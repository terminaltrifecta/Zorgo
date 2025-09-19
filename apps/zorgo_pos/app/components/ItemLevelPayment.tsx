import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { usePaymentItems, usePaymentActions } from "@/app/store/slices/payment";

interface ItemPaymentStatus {
  itemId: string;
  paid: boolean;
  paymentMethod?: "cash" | "card";
  transactionId?: string;
}

export const ItemLevelPayment: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const items = usePaymentItems();
  const { processCardPayment, processCashPayment } = usePaymentActions();

  const [itemStatuses, setItemStatuses] = useState<ItemPaymentStatus[]>(
    items.map(item => ({ itemId: item.id, paid: false }))
  );
  const [processingItemId, setProcessingItemId] = useState<string | null>(null);

  const updateItemStatus = (itemId: string, updates: Partial<ItemPaymentStatus>) => {
    setItemStatuses(prev =>
      prev.map(status =>
        status.itemId === itemId ? { ...status, ...updates } : status
      )
    );
  };

  const handleItemPayment = async (itemId: string, method: "cash" | "card") => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    setProcessingItemId(itemId);

    try {
      let result;
      const itemTotal = item.total;

      if (method === "cash") {
        // For simplicity, assume exact change for item-level cash payments
        result = await processCashPayment(itemTotal);
      } else {
        result = await processCardPayment();
      }

      updateItemStatus(itemId, {
        paid: true,
        paymentMethod: method,
        transactionId: `${method}_${Date.now()}`,
      });

      // Check if all items are paid
      const allPaid = itemStatuses.every(status =>
        status.itemId === itemId || status.paid
      );

      if (allPaid) {
        Alert.alert("Payment Complete", "All items have been paid for!", [
          { text: "OK", onPress: onComplete }
        ]);
      }

    } catch (error) {
      Alert.alert("Payment Failed", "Please try again");
      console.error("Item payment error:", error);
    } finally {
      setProcessingItemId(null);
    }
  };

  const getTotalPaid = () => {
    return items
      .filter(item => itemStatuses.find(s => s.itemId === item.id)?.paid)
      .reduce((sum, item) => sum + item.total, 0);
  };

  const getTotalRemaining = () => {
    return items
      .filter(item => !itemStatuses.find(s => s.itemId === item.id)?.paid)
      .reduce((sum, item) => sum + item.total, 0);
  };

  return (
    <View className="flex-1 p-5 bg-gray-50">
      <Text className="text-2xl font-bold text-center mb-1">Pay by Item</Text>
      <Text className="text-sm text-gray-600 text-center mb-5">Each person can pay for their own items</Text>

      {/* Summary */}
      <View className="bg-white p-4 rounded-lg mb-5">
        <View className="flex-row justify-between">
          <Text>Paid: ${getTotalPaid().toFixed(2)}</Text>
          <Text>Remaining: ${getTotalRemaining().toFixed(2)}</Text>
        </View>
      </View>

      <ScrollView className="flex-1">
        {items.map((item) => {
          const status = itemStatuses.find(s => s.itemId === item.id);
          const isPaid = status?.paid || false;
          const isProcessing = processingItemId === item.id;

          return (
            <View
              key={item.id}
              className={`bg-white p-4 rounded-lg mb-3 border-2 ${
                isPaid ? 'border-green-500 bg-green-50' : 'border-transparent'
              }`}
            >
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-semibold flex-1">{item.name}</Text>
                <Text className="text-base font-bold text-gray-700">${item.total.toFixed(2)}</Text>
              </View>

              {isPaid ? (
                <View className="items-center">
                  <Text className="text-green-600 font-semibold">
                    ✅ Paid via {status?.paymentMethod}
                  </Text>
                </View>
              ) : (
                <View className="flex-row gap-3">
                  <TouchableOpacity
                    className="flex-1 p-3 rounded-md bg-green-600 items-center"
                    onPress={() => handleItemPayment(item.id, "cash")}
                    disabled={isProcessing}
                  >
                    <Text className="text-white font-semibold">
                      {isProcessing ? "Processing..." : "💵 Cash"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    className="flex-1 p-3 rounded-md bg-blue-600 items-center"
                    onPress={() => handleItemPayment(item.id, "card")}
                    disabled={isProcessing}
                  >
                    <Text className="text-white font-semibold">
                      {isProcessing ? "Processing..." : "💳 Card"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};