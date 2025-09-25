import React from "react";
import { View, Text } from "react-native";
import { format as formatDate, parseISO } from "date-fns";
import { ReceiptComponentProps } from "../../config/props";
import "../../global.css";

export default function DateTime({
  order,
  layout,
  component,
}: ReceiptComponentProps) {
  // Merge default properties with layout overrides
  const mergedProps = {
    ...(component.default_properties as any),
    ...(layout.properties as any)
  };

  // Destructure what we need
  const {
    fontSize,
    alignment,
    showSeconds,
    format, // DB default: "MM/DD/YYYY hh:mm A"
  } = mergedProps;

  // Convert alignment to NativeWind classes
  const alignClass =
    alignment === "center"
      ? "text-center"
      : alignment === "right"
        ? "text-right"
        : "text-left";

  // Convert fontSize to NativeWind (assuming standard sizes)
  const textSize =
    fontSize === "10px"
      ? "text-xs"
      : fontSize === "12px"
        ? "text-sm"
        : fontSize === "14px"
          ? "text-base"
          : "text-sm";

  // Extract timestamp from order - format: "2025-07-27 10:55:00+00"
  const timestamp = order.time_placed;

  let formattedDateTime = "";

  try {
    if (timestamp) {
      // Parse the ISO string and format it
      const date = parseISO(timestamp.toString());
      const formatString = showSeconds
        ? `${format}:ss`
        : format;
      formattedDateTime = formatDate(date, formatString);
    } else {
      // Fallback to current time if no timestamp
      const now = new Date();
      const formatString = showSeconds
        ? `${format}:ss`
        : format;
      formattedDateTime = formatDate(now, formatString);
    }
  } catch (error) {
    // Fallback if parsing fails
    formattedDateTime = new Date().toLocaleString();
  }

  return (
    <View className="w-full px-4 mb-2">
      <View className={alignClass}>
        <Text className={`${textSize} text-gray-600`}>
          {formattedDateTime}
        </Text>
      </View>
    </View>
  );
};
