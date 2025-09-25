import React from "react";
import { View, Text } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import "../../global.css";

export default function CustomerInfo({
  order,
  layout,
  component,
}: ReceiptComponentProps) {
  // Merge default properties with layout overrides
  const mergedProps = {
    ...(component.default_properties as any),
    ...(layout.properties as any),
  };

  // Destructure what we need
  const { fontSize, alignment, showName, showPhone, showEmail } = mergedProps;

  // Convert alignment to NativeWind classes
  const alignClass =
    alignment === "center"
      ? "text-center"
      : alignment === "right"
        ? "text-right"
        : "text-left";

  // Convert fontSize to NativeWind (assuming standard sizes)
  const textSize =
    fontSize === "12px"
      ? "text-xs"
      : fontSize === "14px"
        ? "text-sm"
        : fontSize === "16px"
          ? "text-base"
          : "text-sm";

  const customerName =
    order.customer?.first_name + " " + order.customer?.last_name;
  const customerPhone = order.customer?.phone;
  const customerEmail = order.customer?.email;

  // Don't render if no customer info to show
  if (!customerName && !customerPhone && !customerEmail) {
    return null;
  }

  return (
    <View className="w-full px-4 mb-3">
      {showName && customerName && (
        <View className={alignClass}>
          <Text className={`${textSize} text-black`}>
            <Text className="font-medium">Customer:</Text> {customerName}
          </Text>
        </View>
      )}
      {showPhone && customerPhone && (
        <View className={alignClass}>
          <Text className={`${textSize} text-gray-600`}>{customerPhone}</Text>
        </View>
      )}
      {showEmail && customerEmail && (
        <View className={alignClass}>
          <Text className={`${textSize} text-gray-600`}>{customerEmail}</Text>
        </View>
      )}
    </View>
  );
}
