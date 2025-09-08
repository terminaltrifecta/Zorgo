import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  ActivityIndicator 
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { clearWorkingOrder } from "../redux/slices/salesSlice";
import { PaymentMethodType } from "../stores/usePaymentStore";
import { useTerminal, useTerminalReady } from "./TerminalInitializer";
import { 
  itemLevelPaymentService, 
  GroupPaymentSession, 
  ItemPaymentDetails 
} from "../services/itemLevelPaymentService";

interface ItemLevelPaymentScreenProps {
  onComplete: () => void;
  onCancel: () => void;
}

export function ItemLevelPaymentScreen({ onComplete, onCancel }: ItemLevelPaymentScreenProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const terminal = useTerminal();
  const isTerminalReady = useTerminalReady();

  // Redux state
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const locationId = useAppSelector((state) => state.restaurant.SelectedLocation?.location_id);
  const franchiseId = useAppSelector((state) => state.restaurant.SelectedLocation?.franchise_id);

  // Local state
  const [session, setSession] = useState<GroupPaymentSession | null>(null);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingItemIndex, setProcessingItemIndex] = useState<number | null>(null);

  // Initialize session
  useEffect(() => {
    if (workingOrder.items.length > 0) {
      const newSession = itemLevelPaymentService.createGroupPaymentSession(workingOrder);
      setSession(newSession);
    }
  }, [workingOrder]);

  // Update session state
  const refreshSession = () => {
    if (session) {
      const updatedSession = itemLevelPaymentService.getGroupPaymentSession(session.sessionId);
      if (updatedSession) {
        setSession({ ...updatedSession });
      }
    }
  };

  const handleSelectPaymentMethod = (itemIndex: number, method: PaymentMethodType) => {
    if (!session) return;

    itemLevelPaymentService.updateItemPaymentMethod(session.sessionId, itemIndex, method);
    refreshSession();
    setSelectedItemIndex(null);
  };

  const handleProcessItemPayment = async (itemIndex: number) => {
    if (!session || !locationId || !franchiseId) return;

    setIsProcessing(true);
    setProcessingItemIndex(itemIndex);

    try {
      const result = await itemLevelPaymentService.processItemPayment(
        session.sessionId,
        itemIndex,
        terminal,
        locationId,
        franchiseId
      );

      if (result.success) {
        refreshSession();
        
        // Check if all items are paid
        const updatedSession = itemLevelPaymentService.getGroupPaymentSession(session.sessionId);
        if (updatedSession?.isComplete) {
          Alert.alert(
            "Group Payment Complete!",
            "All items have been paid for successfully.",
            [
              {
                text: "Complete Order",
                onPress: () => {
                  itemLevelPaymentService.completeGroupPaymentSession(session.sessionId);
                  dispatch(clearWorkingOrder());
                  onComplete();
                }
              }
            ]
          );
        }
      } else {
        Alert.alert("Payment Failed", result.error || "Unknown error occurred");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to process payment");
      console.error("Item payment error:", error);
    } finally {
      setIsProcessing(false);
      setProcessingItemIndex(null);
    }
  };

  const handleCancel = () => {
    if (session) {
      Alert.alert(
        "Cancel Group Payment",
        "Are you sure you want to cancel? Any completed payments may need to be refunded.",
        [
          { text: "Continue", style: "cancel" },
          { 
            text: "Cancel", 
            style: "destructive",
            onPress: () => {
              itemLevelPaymentService.cancelGroupPaymentSession(session.sessionId);
              onCancel();
            }
          }
        ]
      );
    } else {
      onCancel();
    }
  };

  const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const getPaymentMethodColor = (method: PaymentMethodType) => {
    switch (method) {
      case "card": return "purple";
      case "cash": return "green";
      case "split": return "blue";
      default: return "gray";
    }
  };

  const getPaymentMethodIcon = (method: PaymentMethodType) => {
    switch (method) {
      case "card": return "card";
      case "cash": return "cash";
      case "split": return "card";
      default: return "help";
    }
  };

  if (!session) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text className="text-xl font-semibold text-gray-800 mt-4">
          Preparing Item Payment...
        </Text>
      </View>
    );
  }

  const summary = itemLevelPaymentService.getPaymentSummary(session.sessionId);

  return (
    <View className="flex-1 bg-gray-50 p-6">
      <Text className="text-2xl font-bold text-center mb-6">Group Payment</Text>

      {/* Payment Summary */}
      <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
        <Text className="text-lg font-semibold mb-4">Payment Summary</Text>
        
        {summary && (
          <View className="space-y-2">
            <View className="flex-row justify-between">
              <Text className="text-gray-600">Items Paid:</Text>
              <Text className="font-medium">{summary.paidItems} / {summary.totalItems}</Text>
            </View>
            
            <View className="flex-row justify-between">
              <Text className="text-gray-600">Amount Paid:</Text>
              <Text className="font-medium">{formatCurrency(summary.paidAmount)}</Text>
            </View>
            
            <View className="flex-row justify-between border-t border-gray-200 pt-2">
              <Text className="text-lg font-bold">Remaining:</Text>
              <Text className="text-lg font-bold text-red-600">
                {formatCurrency(summary.remainingAmount)}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Items List */}
      <View className="bg-white rounded-lg shadow-sm flex-1">
        <Text className="text-lg font-semibold p-4 border-b border-gray-200">
          Items to Pay
        </Text>
        
        <ScrollView className="flex-1">
          {session.itemPayments.map((itemPayment, index) => {
            const isSelected = selectedItemIndex === index;
            const isCurrentlyProcessing = processingItemIndex === index;
            
            return (
              <View 
                key={index} 
                className={`p-4 border-b border-gray-100 ${
                  itemPayment.isPaid ? "bg-green-50" : "bg-white"
                }`}
              >
                <View className="flex-row justify-between items-start mb-3">
                  <View className="flex-1">
                    <Text className="font-medium text-lg">{itemPayment.itemName}</Text>
                    <Text className="text-gray-600">
                      {formatCurrency(itemPayment.totalAmount)}
                    </Text>
                  </View>
                  
                  {itemPayment.isPaid ? (
                    <View className="flex-row items-center">
                      <Ionicons name="checkmark-circle" size={24} color="#059669" />
                      <Text className="ml-2 text-green-600 font-medium">Paid</Text>
                    </View>
                  ) : (
                    <View className="flex-row items-center space-x-2">
                      <Ionicons 
                        name={getPaymentMethodIcon(itemPayment.paymentMethod) as any} 
                        size={20} 
                        color={getPaymentMethodColor(itemPayment.paymentMethod) === "purple" ? "#7c3aed" : 
                               getPaymentMethodColor(itemPayment.paymentMethod) === "green" ? "#059669" : "#2563eb"} 
                      />
                      <Text className={`font-medium ${
                        getPaymentMethodColor(itemPayment.paymentMethod) === "purple" ? "text-purple-600" :
                        getPaymentMethodColor(itemPayment.paymentMethod) === "green" ? "text-green-600" : "text-blue-600"
                      }`}>
                        {itemPayment.paymentMethod.charAt(0).toUpperCase() + itemPayment.paymentMethod.slice(1)}
                      </Text>
                    </View>
                  )}
                </View>

                {!itemPayment.isPaid && (
                  <View className="space-y-2">
                    {/* Payment Method Selection */}
                    {isSelected ? (
                      <View className="flex-row space-x-2">
                        <TouchableOpacity
                          onPress={() => handleSelectPaymentMethod(index, "card")}
                          className="flex-1 bg-purple-100 p-3 rounded-lg border border-purple-200"
                        >
                          <Text className="text-purple-700 text-center font-medium">Card</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                          onPress={() => handleSelectPaymentMethod(index, "cash")}
                          className="flex-1 bg-green-100 p-3 rounded-lg border border-green-200"
                        >
                          <Text className="text-green-700 text-center font-medium">Cash</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                          onPress={() => setSelectedItemIndex(null)}
                          className="px-4 bg-gray-100 p-3 rounded-lg border border-gray-200"
                        >
                          <Ionicons name="close" size={16} color="#666" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View className="flex-row space-x-2">
                        <TouchableOpacity
                          onPress={() => setSelectedItemIndex(index)}
                          className="flex-1 bg-gray-100 p-3 rounded-lg border border-gray-200"
                        >
                          <Text className="text-gray-700 text-center font-medium">
                            Change Payment Method
                          </Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                          onPress={() => handleProcessItemPayment(index)}
                          disabled={isProcessing}
                          className={`flex-1 p-3 rounded-lg ${
                            isProcessing ? "bg-gray-400" : "bg-purple-600"
                          }`}
                        >
                          {isCurrentlyProcessing ? (
                            <View className="flex-row items-center justify-center">
                              <ActivityIndicator size="small" color="white" />
                              <Text className="text-white font-medium ml-2">Processing...</Text>
                            </View>
                          ) : (
                            <Text className="text-white text-center font-medium">
                              Pay {formatCurrency(itemPayment.totalAmount)}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* Bottom Actions */}
      <View className="pt-4 space-y-3">
        <TouchableOpacity
          onPress={handleCancel}
          disabled={isProcessing}
          className="bg-gray-500 p-4 rounded-lg"
        >
          <Text className="text-white text-center text-lg font-medium">
            Cancel Group Payment
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}