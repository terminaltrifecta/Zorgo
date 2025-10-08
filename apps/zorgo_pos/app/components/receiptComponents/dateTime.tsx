import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { format as formatDate, parseISO } from "date-fns";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles } from "../../utils/receiptStyles";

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
    showSeconds,
    format, // DB default: "MM/DD/YYYY hh:mm A"
    textColor,
  } = mergedProps;

  // Parse styles for text
  const textStyle = parseReceiptStyles({ ...mergedProps, textColor: textColor || "secondary" });

  // Extract timestamp from order - format: "2025-07-27 10:55:00+00"
  const timestamp = order.time_placed;

  let formattedDateTime = "";

  try {
    if (timestamp) {
      // Parse the ISO string and format it
      const date = parseISO(timestamp.toString());
      const formatString = showSeconds
        ? `${format || "MM/dd/yyyy hh:mm a"}:ss`
        : format || "MM/dd/yyyy hh:mm a";
      formattedDateTime = formatDate(date, formatString);
    } else {
      // Fallback to current time if no timestamp
      const now = new Date();
      const formatString = showSeconds
        ? `${format || "MM/dd/yyyy hh:mm a"}:ss`
        : format || "MM/dd/yyyy hh:mm a";
      formattedDateTime = formatDate(now, formatString);
    }
  } catch (error) {
    // Fallback if parsing fails
    formattedDateTime = new Date().toLocaleString();
  }

  return (
    <View style={styles.container}>
      <Text style={textStyle}>
        {formattedDateTime}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
});