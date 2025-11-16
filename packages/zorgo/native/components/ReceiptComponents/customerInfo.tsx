import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../interfaces";
import { parseReceiptStyles } from "../../utils/receiptStyles";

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
  const { showName, showPhone, showEmail, labelColor, textColor } = mergedProps;

  // Parse styles for text elements
  const labelStyle = parseReceiptStyles({ ...mergedProps, textColor: labelColor || "black", fontSize: 30, alignment: "center" });
  const textStyle = parseReceiptStyles({ ...mergedProps, textColor: textColor || "secondary", fontSize: 30, alignment: "center" });
  const customerName =
    order.customer?.first_name + " " + order.customer?.last_name;
  const customerPhone = order.customer?.phone;
  const customerEmail = order.customer?.email;

  // Don't render if no customer info to show
  if (!customerName && !customerPhone && !customerEmail) {
    return null;
  }

  return (
    <View style={styles.container}>
      {showName && customerName && (
        <View>
          <Text style={[textStyle, { fontWeight: "600", textAlign: "center" }]}>{customerName}</Text>
        </View>
      )}

      {showPhone && customerPhone && (
        <View style={styles.row}>
          <Text style={[textStyle, { fontWeight: "600", textAlign: "center" }]}>{customerPhone.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3")}</Text>
        </View>
      )}
      {showEmail && customerEmail && (
        <View style={styles.row}>
          <Text style={[textStyle, { fontWeight: "600" }]}>{customerEmail}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  row: {
    marginBottom: 4,
    flexDirection: 'row',
  },
  boldText: {
    fontWeight: '600',
  },
});