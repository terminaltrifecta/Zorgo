import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

// Store imports
import { useOrderStore } from "../store/useOrderStore";
import { usePaymentStore } from "../store/usePaymentStore";
import { useAppStore } from "../store/useAppStore";
import { ErrorModal } from "../components/ErrorModal";
import { formatCurrency, formatQuantity } from "../lib/utils/formatters";

type PaymentStatus =
  | "idle"
  | "creating"
  | "ready"
  | "processing"
  | "success"
  | "failure";

function PaymentScreen() {
  const router = useRouter();
  const animValue = useRef(new Animated.Value(0)).current;

  // Store hooks
  const { order, getFinalTotal, clearCart } = useOrderStore();
  const { items, customer } = order;
  const { selectedLocation } = useAppStore();
  const { 
 
    processPayment,
    simulationMode,
  } = usePaymentStore();

  // Simplified state
  const [status, setStatus] = useState<PaymentStatus>("idle");
  const [error, setError] = useState<any>(null);
  const [webhookInfo, setWebhookInfo] = useState<any>(null);

  const orderTotal = getFinalTotal();

  // Simplified - payment params handled in store

  useEffect(() => {
    if (items.length) {
      handleCreatePaymentIntent();
    }
  }, []);

  const handleError = (error: any) => {
    setError({ message: error?.message || "Payment failed" });
    setStatus("failure");
  };

  const handleCreatePaymentIntent = async () => {
    setStatus("creating");
    try {
      const result = await processPayment(orderTotal);
      if (result.success) {
        setStatus("ready");
      } else {
        handleError(new Error("Failed to create payment intent"));
      }
    } catch (error) {
      handleError(error);
    }
  };

  const animateAndNavigate = (newStatus: "success" | "failure") => {
    setStatus(newStatus);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start(() => {
      if (newStatus === "success") {
        setTimeout(() => {
          clearCart();
          router.replace("/pages/orderComplete");
        }, 800);
      }
    });
  };

  const handleSimulateSuccess = async () => {
    setStatus("processing");
    try {
      const result = await processPayment(orderTotal);
      if (result.success) {
        setWebhookInfo(result);
        animateAndNavigate("success");
      } else {
        animateAndNavigate("failure");
      }
    } catch (error) {
      animateAndNavigate("failure");
    }
  };

  const handleSimulateFailure = () => {
    setStatus("processing");
    setTimeout(() => animateAndNavigate("failure"), 1000);
  };

  const closeError = () => setError(null);

  const retryPayment = () => {
    closeError();
    handleCreatePaymentIntent();
  };

  // Early return for missing location
  if (!selectedLocation?.location_id || !selectedLocation?.franchise_id) {
    return (
      <View className="flex-1 bg-gray-50 p-6 justify-center items-center">
        <Text className="text-xl text-red-600 text-center mb-4">
          Error: Location not selected
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-500 p-4 rounded-lg"
        >
          <Text className="text-white text-center">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isLoading = status === "creating" || status === "processing";
  const showButtons = status === "ready" || status === "failure";

  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      {/* Header */}
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>

        {/* MVP Testing Banner */}
        <View className="bg-green-50 border border-green-200 p-3 rounded-lg mb-6 items-center">
          <Text className="text-green-800 font-semibold text-lg">
            🎯 MVP Testing Mode
          </Text>
          <Text className="text-green-700 text-sm mt-1">
            Simulated reader connected - webhook testing enabled
          </Text>
          {simulationMode && (
            <Text className="text-green-600 text-xs mt-1">
              ✅ Reader:{" "}
              {"Simulated"}
            </Text>
          )}
        </View>

        {/* Order Summary */}
        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <Text className="text-xl font-semibold mb-4 text-gray-800">
            Order Summary
          </Text>
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-gray-600 text-lg">Items:</Text>
            <Text className="text-gray-800 text-lg font-medium">
              {formatQuantity(
                items.reduce((acc: number, item: any) => acc + item.quantity, 0)
              )}
            </Text>
          </View>
          <View className="border-t border-gray-200 my-3" />
          <View className="flex-row justify-between items-center">
            <Text className="text-xl font-bold text-gray-800">Total:</Text>
            <Text className="text-2xl font-bold text-purple-600">
              {formatCurrency(orderTotal)}
            </Text>
          </View>
        </View>
      </View>

      {/* Payment Status */}
      <View className="flex-1 items-center justify-center">
        {status === "creating" && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Creating payment intent...
            </Text>
            <Text className="text-gray-500 mt-1">
              Setting up payment with reader
            </Text>
          </View>
        )}

        {status === "ready" && (
          <View className="items-center">
            <Ionicons name="card" size={128} color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700 font-semibold">
              Proceed on reader
            </Text>
            <Text className="text-gray-500 mt-1">
              Tap, insert or swipe card on the reader
            </Text>
          </View>
        )}

        {status === "processing" && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Processing payment...
            </Text>
            <Text className="text-gray-500 mt-1">
              Creating order and sending confirmation
            </Text>
          </View>
        )}

        {status === "success" && (
          <Animated.View
            style={{ transform: [{ scale: animValue }], opacity: animValue }}
            className="items-center"
          >
            <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
            <Text className="text-2xl mt-2 text-green-700 font-semibold">
              Payment Successful
            </Text>
            {webhookInfo && (
              <View className="mt-4 bg-green-50 border border-green-200 p-3 rounded-lg">
                <Text className="text-green-800 font-semibold text-sm text-center">
                  🎯 MVP Testing - Webhook Triggered
                </Text>
                <Text className="text-green-700 text-xs mt-1 text-center">
                  Order ID: {webhookInfo.orderId}
                </Text>
                {webhookInfo.webhookTriggered && (
                  <Text className="text-green-600 text-xs mt-1 text-center">
                    ✅ Webhook processed successfully
                  </Text>
                )}
              </View>
            )}
          </Animated.View>
        )}

        {status === "failure" && (
          <Animated.View
            style={{ transform: [{ scale: animValue }], opacity: animValue }}
            className="items-center"
          >
            <Ionicons name="close-circle" size={128} color="#dc2626" />
            <Text className="text-2xl mt-2 text-red-700 font-semibold">
              Payment Failed
            </Text>
          </Animated.View>
        )}
      </View>

      {/* Action Buttons */}
      <View className="gap-3">
        {status === "ready" && (
          <View className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
            <Text className="text-blue-800 font-semibold text-sm text-center mb-2">
              🎯 MVP Testing - Webhook Simulation
            </Text>
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={handleSimulateSuccess}
                disabled={isLoading}
                className="flex-1 bg-green-500 p-3 rounded-lg"
              >
                <Text className="text-white text-center text-base font-bold">
                  ✅ Success + Webhook
                </Text>
                <Text className="text-white text-center text-xs mt-1">
                  Trigger order creation
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSimulateFailure}
                disabled={isLoading}
                className="flex-1 bg-red-500 p-3 rounded-lg"
              >
                <Text className="text-white text-center text-base font-bold">
                  ❌ Failure
                </Text>
                <Text className="text-white text-center text-xs mt-1">
                  Test error handling
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {status === "failure" && (
          <TouchableOpacity
            onPress={retryPayment}
            className="bg-red-600 p-4 rounded-lg active:bg-red-700 shadow-lg"
          >
            <Text className="text-white text-center text-lg font-bold">
              Try Again
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-200 p-4 rounded-xl active:bg-gray-300"
        >
          <Text className="text-gray-800 text-center text-lg font-semibold">
            Cancel
          </Text>
        </TouchableOpacity>
      </View>

      {/* Error Modal */}
      <ErrorModal
        visible={!!error}
        error={error}
        onClose={closeError}
        onRetry={retryPayment}
      />
    </View>
  );
}

export default PaymentScreen;
