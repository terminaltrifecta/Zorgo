// OrderReceipt.tsx
import React, { forwardRef, RefObject } from "react";
import { View, Text, StyleSheet } from "react-native";
import ViewShot, { CaptureOptions } from "react-native-view-shot";
import { captureRef } from "react-native-view-shot";
import { useOrderStore } from "../store";
import type { CartItemData, CustomerData } from "../interfaces";
import { twMerge } from "tailwind-merge";

interface ReceiptProps {
  items: CartItemData[];
  customer: CustomerData;
}

export const OrderReceipt = forwardRef<ViewShot, ReceiptProps>(
  ({ items, customer }, ref) => {
    // Calculate subtotal using the new cart structure
    const subtotal = items.reduce((sum, item) => {
      const itemBasePrice = item.base_price;
      const componentsPrice = item.components.reduce(
        (compSum, component) => compSum + component.price * component.quantity,
        0
      );
      const totalItemPriceInCents = (itemBasePrice + componentsPrice) * item.quantity;
      return sum + totalItemPriceInCents;
    }, 0) / 100; // Convert from cents to dollars

    const tax = subtotal * 0.06; // 6% tax
    const total = subtotal + tax;

    const formatCurrency = (amount: number) => {
      return amount.toFixed(2);
    };

    const currentDate = new Date();
    // Use default print settings since we removed the print store complexity
    const pixelWidth = 384; // Standard thermal printer width
    const textSize = "text-sm";
    const lineSpacing = "leading-tight";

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
            Order #{Date.now()}
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            Name: {customer.first_name} {customer.last_name}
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
            {items.map((item) => (
              <View key={item.stagingOrderItemId} className="w-full">
                {/* Item header with quantity and price */}
                <View className="flex flex-row justify-between items-start w-full">
                  <Text className={twMerge("font-bold", textSize)}>
                    {item.quantity}x
                  </Text>
                  <Text className={twMerge("text-right", textSize)}>
                    ${formatCurrency((item.base_price / 100) * item.quantity)}
                  </Text>
                </View>

                {/* Item name on its own line */}
                <Text className={twMerge("break-words w-full", textSize)}>
                  {item.item_name}
                </Text>

                {item.comments && (
                  <Text
                    className={twMerge("self-start italic mt-1 ml-4", textSize)}
                  >
                    Comments: {item.comments}
                  </Text>
                )}

                {/* Show components instead of modifications */}
                {item.components.map((component, idx) => (
                  <Text key={idx} className={twMerge("ml-4", textSize)}>
                    • {component.component_name} x{component.quantity} (${formatCurrency(component.price / 100)})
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

// Wrapper component that uses the store data
export const ConnectedOrderReceipt = forwardRef<ViewShot>((_, ref) => {
  const { items, customer } = useOrderStore();
  return <OrderReceipt ref={ref} items={items} customer={customer} />;
});
