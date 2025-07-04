import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import {
  clearWorkingOrder,
  selectOrderTotal,
  simulatePaymentSuccessThunk,
} from "../redux/slices/salesSlice";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

function PaymentScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMountedRef = useRef(true);

  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);

  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "failure"
  >("idle");
  const animValue = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    React.useCallback(() => {
      setPaymentStatus("idle");
      animValue.setValue(0);
      isMountedRef.current = true;
      return () => {
        isMountedRef.current = false;
      };
    }, [animValue])
  );

  const simulatePaymentSuccess = async () => {
    if (!workingOrder.items.length || !selectedLocation?.location_id) {
      console.log("[UI] Cannot simulate payment: missing items or location");
      return;
    }

    console.log("[UI] Simulating payment success...");
    setPaymentStatus("processing");

    try {
      const paymentParams = {
        cart: { items: workingOrder.items },
        time: 15, // minutes until order is requested
        locationId: selectedLocation.location_id.toString(),
        franchiseId: selectedLocation.franchise_id || 1,
        paymentType: "POS_SIMULATED",
        customerInfo: {
          firstName: workingOrder.customer.first_name,
          lastName: workingOrder.customer.last_name,
          email: workingOrder.customer.email,
          phone: workingOrder.customer.phone_number,
        },
      };

      const result: any = await dispatch(
        simulatePaymentSuccessThunk(paymentParams)
      );

      if (!isMountedRef.current) return;

      if (result?.payload?.success) {
        console.log(
          "[UI] Payment simulation completed successfully:",
          result.payload
        );
        runAnimationAndNavigate("success");
      } else {
        console.error("[UI] Payment simulation failed:", result);
        runAnimationAndNavigate("failure");
      }
    } catch (error) {
      console.error("[UI] Error during payment simulation:", error);
      if (isMountedRef.current) {
        runAnimationAndNavigate("failure");
      }
    }
  };

  const runAnimationAndNavigate = (status: "success" | "failure") => {
    setPaymentStatus(status);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start(() => {
      if (status === "success") {
        setTimeout(() => {
          if (!isMountedRef.current) return;
          dispatch(clearWorkingOrder());
          router.replace("/main/order-complete");
        }, 800);
      }
    });
  };

  if (!selectedLocation?.location_id) {
    return (
      <View className="flex-1 bg-gray-50 p-6 justify-center items-center">
        <Text className="text-xl text-red-600 text-center mb-4">
          Error: No location selected.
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

  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>
        <View className="bg-green-50 border border-green-200 p-3 rounded-lg mb-6 items-center">
          <Text className="text-green-800 font-semibold text-lg">
            💳 Payment Simulation Mode
          </Text>
          <Text className="text-green-700 text-sm mt-1">
            No card reader required - testing mode enabled
          </Text>
        </View>

        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <Text className="text-xl font-semibold mb-4 text-gray-800">
            Order Summary
          </Text>
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-gray-600 text-lg">Items:</Text>
            <Text className="text-gray-800 text-lg font-medium">
              {workingOrder.items.reduce((acc, item) => acc + item.quantity, 0)}
            </Text>
          </View>
          <View className="border-t border-gray-200 my-3" />
          <View className="flex-row justify-between items-center">
            <Text className="text-xl font-bold text-gray-800">Total:</Text>
            <Text className="text-2xl font-bold text-purple-600">
              ${orderTotal.toFixed(2)}
            </Text>
          </View>
        </View>
      </View>

      <View className="flex-1 items-center justify-center">
        {paymentStatus === "processing" && (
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
        {paymentStatus === "success" && (
          <Animated.View
            style={{ transform: [{ scale: animValue }], opacity: animValue }}
            className="items-center"
          >
            <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
            <Text className="text-2xl mt-2 text-green-700 font-semibold">
              Payment Successful
            </Text>
          </Animated.View>
        )}
        {paymentStatus === "failure" && (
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

      <View className="gap-3">
        {paymentStatus === "idle" && (
          <TouchableOpacity
            onPress={simulatePaymentSuccess}
            className="p-4 rounded-xl bg-purple-600 active:bg-purple-700 shadow-lg"
            disabled={!workingOrder.items.length}
          >
            <Text className="text-white text-center text-xl font-bold">
              💳 Simulate Payment
            </Text>
          </TouchableOpacity>
        )}
        {paymentStatus === "failure" && (
          <TouchableOpacity
            onPress={simulatePaymentSuccess}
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
    </View>
  );
}

export default PaymentScreen;
