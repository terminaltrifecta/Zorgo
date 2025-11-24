import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { format as formatDate, addMinutes } from "date-fns";
import { ReceiptComponentProps } from "../../../universal/interfaces";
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
  //todo: cleanup hardcoded font size and weight
  const textStyle = parseReceiptStyles({ ...mergedProps, textColor: textColor || "secondary", fontSize: 30 });


  // Calculate due time by adding time_requested (minutes) to time_placed
  // time_requested is an integer representing minutes, not a timestamp
  let urgencyText = "";

  try {
    if (order.method_id === 2) {
      const timePlaced = new Date(order.time_placed);
      const dueTime = addMinutes(timePlaced, 20);
      const formatString = showSeconds
        ? `${format || "MM/dd/yyyy hh:mm a"}:ss`
        : format || "MM/dd/yyyy hh:mm a";
      urgencyText = formatDate(dueTime, formatString);
      urgencyText = "Due at: \n" + urgencyText;
    } else {
      urgencyText = "Kiosk Order";
      if (order.type_id === 1) {
        urgencyText = urgencyText + " - Dine In";
      } else {
        urgencyText = urgencyText + " - To Go";
      }

    }
  } catch (error) {
    urgencyText = new Date().toLocaleString();
  }

  return (
    <View style={styles.container}>
      <Text style={[textStyle, { fontWeight: "600" }]}>
        {urgencyText}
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