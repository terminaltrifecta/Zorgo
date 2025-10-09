import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles } from "../../utils/receiptStyles";

export default function ItemList({
  order,
  layout,
  component,
}: ReceiptComponentProps) {
  console.log("=== ItemList DEBUG ===");
  console.log("order:", order);
  console.log("layout:", layout);
  console.log("component:", component);
  console.log("order.items:", order.items);

  // Merge default properties with layout overrides
  const mergedProps = {
    ...(component.default_properties as any),
    ...(layout.properties as any)
  };

  console.log("mergedProps:", mergedProps);

  // Destructure what we need
  const {
    showPrices,
    showModifiers,
    showQuantities,
    itemColor,
    modifierColor,
  } = mergedProps;

  console.log("showPrices:", showPrices, "showModifiers:", showModifiers, "showQuantities:", showQuantities);

  // Parse styles for different text elements
  const itemStyle = parseReceiptStyles({ ...mergedProps, textColor: itemColor || "black" });
  const modifierStyle = parseReceiptStyles({ ...mergedProps, textColor: modifierColor || "secondary" });

  console.log("itemStyle:", itemStyle);
  console.log("modifierStyle:", modifierStyle);

  // Handle case where order.items might be undefined or empty
  if (!order.items || order.items.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={itemStyle}>No items in this order</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {order.items.map((item: any, index: number) => (
        <View key={index} style={styles.itemContainer}>
          {/* Main item row */}
          <View style={styles.itemRow}>
            <View style={styles.itemNameContainer}>
              <Text style={itemStyle}>
                {showQuantities && item.quantity > 1 && `${item.quantity}x `}
                {item.name}
              </Text>
            </View>
            {showPrices && (
              <Text style={[itemStyle, styles.priceText]}>
                ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
              </Text>
            )}
          </View>

          {/* Modifiers */}
          {showModifiers && item.components && item.components.length > 0 && (
            <View style={styles.modifiersContainer}>
              {item.components.map(
                (comp: any, i: number) =>
                  !comp.is_base && (
                    <Text key={i} style={modifierStyle}>
                      - {comp.name}
                      {(comp.upcharge ?? 0) > 0 &&
                        ` (+$${(comp.upcharge ?? 0).toFixed(2)})`}
                    </Text>
                  )
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
  },
  itemContainer: {
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemNameContainer: {
    flex: 1,
  },
  priceText: {
    marginLeft: 16,
  },
  modifiersContainer: {
    marginLeft: 16,
    marginTop: 4,
  },
});