// OrderReceipt.tsx
import React, { forwardRef, RefObject } from "react";
import { View, Text, StyleSheet } from "react-native";
import ViewShot, { CaptureOptions } from "react-native-view-shot";
import { Order } from "../interfaces";
import { captureRef } from "react-native-view-shot";
import { useAppSelector } from "../redux/hooks";
import { twMerge } from "tailwind-merge";

export const OrderReceipt = forwardRef<ViewShot, { order: Order }>(
  ({ order }, ref) => {
    // Calculate subtotal - summing item prices and modifications
    const subtotal = order.items.reduce((sum, item) => {
      const basePrice = item.price * item.quantity;
      const modificationTotal =
        (item.modifications || []).reduce(
          (modSum, mod) => modSum + mod.price / 100,
          0
        ) * item.quantity; // Apply mods to quantity

      return sum + basePrice + modificationTotal;
    }, 0);

    const tax = subtotal * 0.06; // 6% tax
    const total = subtotal + tax;

    const formatCurrency = (amount: number) => {
      return amount.toFixed(2);
    };

    const currentDate = new Date();
    const { pixelWidth, textSize, lineSpacing } = useAppSelector(
      (state) => state.print
    );

    return (
      <ViewShot
        ref={ref}
        options={{ format: "jpg", quality: 0.9, width: pixelWidth }}
      >
        <View
          className={twMerge(
            "bg-white flex flex-col items-center px-4 py-3 text-center",
            textSize,
            `w-[${pixelWidth}px]`
          )}
        >
          {/* Header Section */}
          <Text className={twMerge("text-center font-bold mb-1", textSize)}>
            Amigos Street Tacos
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            Order #{order.order_id}
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            Name: {order.name}
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            {currentDate.toLocaleDateString()}{" "}
            {currentDate.toLocaleTimeString()}
          </Text>

          {/* Divider */}
          <View className="border-b border-gray-300 w-full my-3" />

          {/* Items Section */}
          <View
            className={twMerge("w-full flex flex-col space-y-3", lineSpacing)}
          >
            {order.items.map((item) => (
              <View key={item.ordered_item_id} className="w-full">
                {/* Item header with quantity and price */}
                <View className="flex flex-row justify-between items-start w-full">
                  <Text className={twMerge("font-bold", textSize)}>
                    {item.quantity}x
                  </Text>
                  <Text className={twMerge("text-right", textSize)}>
                    ${formatCurrency(item.price * item.quantity)}
                  </Text>
                </View>

                {/* Item name on its own line */}
                <Text className={twMerge("break-words w-full", textSize)}>
                  {item.name}
                </Text>

                {item.comments && (
                  <Text
                    className={twMerge("self-start italic mt-1 ml-4", textSize)}
                  >
                    Comments: {item.comments}
                  </Text>
                )}

                {(item.modifications || []).map((mod, idx) => (
                  <Text key={idx} className={twMerge("ml-4", textSize)}>
                    • {mod.modification} (${formatCurrency(mod.price / 100)})
                  </Text>
                ))}
              </View>
            ))}
          </View>

          {/* Divider */}
          <View className="border-b border-gray-300 w-full my-3" />

          {/* Total Section */}
          <View className="w-full space-y-1">
            <View className="flex flex-row justify-between">
              <Text className={twMerge("", textSize)}>Subtotal:</Text>
              <Text className={twMerge("text-right", textSize)}>
                ${formatCurrency(subtotal)}
              </Text>
            </View>
            <View className="flex flex-row justify-between">
              <Text className={twMerge("", textSize)}>Tax (6%):</Text>
              <Text className={twMerge("text-right", textSize)}>
                ${formatCurrency(tax)}
              </Text>
            </View>
            <View className="flex flex-row justify-between">
              <Text className={twMerge("font-medium", textSize)}>Total:</Text>
              <Text className={twMerge("text-right font-bold", textSize)}>
                ${formatCurrency(total)}
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="mt-4 space-y-1">
            <Text className={twMerge("text-center", textSize)}>
              Thank you for your order!
            </Text>
            <Text className={twMerge("text-center", textSize)}>
              Visit us again!
            </Text>
            <Text className={twMerge("text-center font-bold mt-2", textSize)}>
              Ordering Powered by Zorgo!
            </Text>
            <Text
              className={twMerge("text-center text-gray-600 text-xs", textSize)}
            >
              zorgotech.com
            </Text>
          </View>
        </View>
      </ViewShot>
    );
  }
);

export const captureReceiptAsUri = async (
  receiptRef: RefObject<ViewShot>,
  options: {
    format?: "png" | "jpg" | "webm" | "raw";
    quality?: number;
    result?: "tmpfile" | "base64" | "data-uri" | "zip-base64";
    width?: number;
    height?: number;
  } = {}
): Promise<string> => {
  if (!receiptRef.current) {
    throw new Error("Receipt reference is not available");
  }

  const captureOptions: CaptureOptions = {
    ...options,
  };

  try {
    // Capture the receipt view and return the URI
    return await captureRef(receiptRef.current, captureOptions);
  } catch (error) {
    console.error("Failed to capture receipt", error);
    throw error;
  }
};

export default {
  // Export key components or functions from this file
};
