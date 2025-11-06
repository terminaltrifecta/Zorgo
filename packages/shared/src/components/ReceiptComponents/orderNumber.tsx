import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../interfaces";
import { parseReceiptStyles } from "../../utils/receiptStyles";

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
  const { prefix, textColor } = mergedProps;

  // Parse styles for text
  const textStyle = parseReceiptStyles({ ...mergedProps, textColor: textColor || "black", fontSize: 30 });

  return (
    <View style={styles.container}>
      <Text style={[textStyle, { fontWeight: "600" }]}>
        {prefix || "Order #"}{order.order_id}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
});