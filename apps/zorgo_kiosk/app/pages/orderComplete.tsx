import React, { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";

/**
 * A simple confirmation screen displayed after a successful payment.
 * Automatically returns to the phone-lookup screen after a short delay,
 * while also giving staff a manual button to start the next order immediately.
 */
export default function OrderComplete() {
  const router = useRouter();

  // Auto-redirect after 5 seconds so the kiosk is ready for the next customer
  useEffect(() => {
    const timeout = setTimeout(() => {
      router.replace("/pages/phone-lookup");
    }, 5000);
    return () => clearTimeout(timeout);
  }, [router]);

  return (
    <View className="flex-1 items-center justify-center bg-green-50 p-6">
      <Text className="text-4xl font-bold text-green-700 mb-4">
        Order Complete!
      </Text>
      <Text className="text-lg text-green-700 mb-8 text-center">
        Thank you for your purchase.
      </Text>

      <TouchableOpacity
        onPress={() => router.replace("/pages/phone-lookup")}
        className="bg-green-600 px-6 py-3 rounded-lg"
      >
        <Text className="text-white text-lg font-semibold">
          Start New Order
        </Text>
      </TouchableOpacity>
    </View>
  );
}
