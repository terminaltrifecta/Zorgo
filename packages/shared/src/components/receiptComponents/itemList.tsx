import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../interfaces";
import { parseReceiptStyles } from "../../utils/receiptStyles";
import { useGetScaleFactor } from "../../store/PrinterStore"; // will be removed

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
    showQuantities,
    itemColor,
    modifierColor,
  } = mergedProps;

  const scaleFactor = useGetScaleFactor();

  // Parse styles for different text elements
  const itemStyle = parseReceiptStyles({ ...mergedProps, textColor: itemColor || "black", fontSize: 15 * scaleFactor });
  const modifierStyle = parseReceiptStyles({ ...mergedProps, textColor: modifierColor || "secondary", fontSize: 15 * scaleFactor });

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

  order.items.forEach((item, idx) => {
    console.log(`Item ${idx}:`, item.name, "components:", item.components?.length || 0);
  });

  return (
    <View style={styles.container}>
      {order.items.map((item, index) => (
        <View key={index} style={styles.itemContainer}>
          {/* Main item row */}
          <View style={styles.itemRow}>
            <View style={styles.itemNameContainer}>
              <Text style={[itemStyle, { fontWeight: "600" }]}>
                {item.quantity > 1 && `${item.quantity}x `}
                {item.name}
              </Text>
            </View>
            {(
              // show price as sum of item plus comp.upcharge for all components
              <Text style={[itemStyle, styles.priceText, { fontWeight: "600" }]}>
                ${(((item.price ?? 0) / 100) * (item.quantity || 1) + (item.components?.reduce((sum, comp) => sum + ((comp.upcharge ?? 0) / 100) * (item.quantity || 1), 0) || 0)).toFixed(2)}

              </Text>
            )}
          </View>

          {/* Modifiers/Components */}
          {item.components && item.components.length > 0 && (
            <View style={styles.modifiersContainer}>
              {item.components
                .filter(comp => !comp.is_base) // Only show selected components, not base components
                .map((comp, i) => (
                  <Text key={`${comp.component_id}-${i}`} style={[modifierStyle, { fontWeight: "600" }]}>
                    - {comp.name}

                    {/** 
 * 
 * {(comp.upcharge && comp.upcharge > 0) ? (
                      <View style={styles.itemRow}>
                        <Text style={[modifierStyle, { fontWeight: '600' }]}>
                          {` (+$${((comp.upcharge ?? 0) / 100).toFixed(2)})`}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.itemRow}>
                        <Text style={[modifierStyle, { fontWeight: '600' }]}>
                          {` (+$${((comp.upcharge ?? 0) / 100).toFixed(2)})`}
                        </Text>
                      </View>
                    )}
 * 
                    amigos doesnt like price tags on components. makes ticket too long
 * 
*/}

                  </Text>
                ))}
            </View>
          )}

          {item.notes && (
            <Text style={[itemStyle, { fontWeight: '600' }]}>{item.notes}</Text>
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