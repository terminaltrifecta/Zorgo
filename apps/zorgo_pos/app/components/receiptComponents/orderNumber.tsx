import React from "react";
import { View, Text } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import "../../global.css";

export default function OrderNumber({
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
  const { fontSize, alignment, prefix, fontWeight } = mergedProps;

  const alignClass =
    alignment === "center"
      ? "text-center"
      : alignment === "right"
        ? "text-right"
        : "text-left";

  const textSize =
    fontSize === "12px"
      ? "text-xs"
      : fontSize === "14px"
        ? "text-sm"
        : fontSize === "16px"
          ? "text-base"
          : fontSize === "18px"
            ? "text-lg"
            : "text-sm";

  // Convert fontWeight to NativeWind class
  const fontClass = fontWeight === "bold" ? "font-bold" : "font-normal";

  return (
    <View className="w-full px-4 mb-3">
      <View className={alignClass}>
        <Text className={`${textSize} ${fontClass} text-black`}>
          {prefix}
          {order.order_id}
        </Text>
      </View>
    </View>
  );
}
