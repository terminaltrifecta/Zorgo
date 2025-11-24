import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../interfaces";
import { parseReceiptStyles } from "../../utils/receiptStyles";
import { useGetMenu } from "../../../universal/store/MenuStore";

export default function ItemList({
  order,
  layout,
  component,
}: ReceiptComponentProps) {
  const menu = useGetMenu();

  // Merge default properties with layout overrides
  const mergedProps = {
    ...(component.default_properties as any),
    ...(layout.properties as any)
  };

  // Destructure what we need
  const {
    showPrices,
    showQuantities,
    itemColor,
    modifierColor,
  } = mergedProps;

  // Parse styles for different text elements
  const itemStyle = parseReceiptStyles({ ...mergedProps, textColor: itemColor || "black", fontSize: 30 });
  const modifierStyle = parseReceiptStyles({ ...mergedProps, textColor: modifierColor || "secondary", fontSize: 30 });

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

          {/* Render rules selections */}
          {item.selections && item.selections.length > 0 && (
            <View style={styles.modifiersContainer}>
              {item.selections.map((ruleSelection) => {
                const menuItem = menu.find((m) => m.item_id === item.item_id);
                const rule = menuItem?.rules?.find((r) => r.rule_id === ruleSelection.rule_id);
                return (
                  <View key={ruleSelection.rule_id}>
                    <Text style={[modifierStyle, { fontWeight: "600", marginBottom: 2 }]}>
                      {rule?.group_name || `Rule ${ruleSelection.rule_id}`}
                    </Text>
                    {ruleSelection.selections.map((selection) => (
                      <Text key={selection.id} style={[modifierStyle, { fontWeight: "600" }]}>
                        - {selection.name} {selection.upcharge > 0 ? `+$${(selection.upcharge / 100).toFixed(2)}` : ""}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>
          )}

          {item.components && item.components.filter(c => c.quantity_servings === 0).length > 0 && (
            <View style={styles.modifiersContainer}>
              <Text style={[modifierStyle, { fontWeight: "600", marginBottom: 2 }]}>
                Removed Ingredients
              </Text>
              {item.components.map((component, compIndex) => {
                if (component.quantity_servings === 0) {
                  return (
                    <Text key={compIndex} style={[modifierStyle, { fontWeight: "600" }]}>
                      - {component.name}
                    </Text>
                  );
                }
                return null;
              })}
            </View>
          )}
          {item.notes && (
            <Text style={[itemStyle, { fontWeight: '600' }]}>{"Comments from customer: " + item.notes}</Text>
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