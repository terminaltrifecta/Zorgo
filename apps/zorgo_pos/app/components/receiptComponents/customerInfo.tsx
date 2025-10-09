import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles } from "../../utils/receiptStyles";
import { useGetScaleFactor } from "../../store/slices/printer";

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
  const scaleFactor = useGetScaleFactor();

  // Parse styles for text elements
  const labelStyle = parseReceiptStyles({ ...mergedProps, textColor: labelColor || "black", fontSize: 20 * scaleFactor });
  const textStyle = parseReceiptStyles({ ...mergedProps, textColor: textColor || "secondary", fontSize: 20 * scaleFactor });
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
        <View style={styles.row}>
          <Text style={[labelStyle, styles.boldText]}>
            Customer:
          </Text>

        </View>
      )}
      <View style={styles.row}>
        <Text style={[textStyle, { fontWeight: "600" }]}>{customerName}</Text>
      </View>
      {showPhone && customerPhone && (
        <View style={styles.row}>
          <Text style={[textStyle, { fontWeight: "600" }]}>{customerPhone}</Text>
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