import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../interfaces";
import { useGetMenu } from "../../../universal/store/MenuStore";


function Divider() {
  return (
    <View style={styles.divider}>
    </View>
  )
}

/*
i am going to redo this system
*/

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


  // Handle case where order.items might be undefined or empty
  if (!order.items || order.items.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.itemStyle}>No items in this order</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.container}>
        {order.items.map((item, index) => (
          <View key={index} style={styles.itemContainer}>
            {/* Main item row */}
            <View style={styles.itemRow}>
              <View style={styles.itemNameContainer}>
                <Text style={[styles.itemStyle, { fontWeight: "600" }]}>
                  {item.quantity}x {item.name}
                </Text>
              </View>


            </View>

            {/* Render rules selections */}
            {item.selections && item.selections.length > 0 && (
              <View style={styles.modifiersContainer}>
                {item.selections?.map((ruleSelection) => {
                  return (
                    <View key={ruleSelection.rule_id}>
                      <Text style={[styles.modifierGroupNameStyle, { fontWeight: "600", marginBottom: 2 }]}>
                        {ruleSelection.group_name}
                      </Text>
                      {ruleSelection.selections.map((selection) => (
                        <Text
                          key={selection.id}
                          style={[styles.modifierNameStyle, { fontWeight: "600" }]}>
                          {selection.name}
                        </Text>
                      ))}
                    </View>
                  );
                })}
              </View>
            )}

            {item.components && item.components.filter(c => c.quantity_servings === 0).length > 0 && (
              <View style={styles.modifiersContainer}>
                <Text style={[styles.modifierGroupNameStyle, { fontWeight: "600", marginBottom: 2 }]}>
                  Removed Ingredients
                </Text>
                {item.components.map((component, compIndex) => {
                  if (component.quantity_servings === 0) {
                    return (
                      <Text key={compIndex} style={[styles.modifierNameStyle, { fontWeight: "600" }]}>
                        {component.name}
                      </Text>
                    );
                  }
                  return null;
                })}
              </View>
            )}
            {item.notes && (
              <Text style={[styles.modifierNameStyle, { fontWeight: '600' }]}>{"Comments from customer: " + item.notes}</Text>
            )}
            {item.comments && (
              <Text style={[styles.modifierNameStyle, { fontWeight: '600' }]}>{"Comments from customer: " + item.comments}</Text>
            )}

            <Divider />

          </View>

        ))}
      </View>
      <View style={styles.tipContainer}>
        {order.charges.reduce((sum, charge) => sum + (charge.tip || 0), 0) > 0 && (
          <Text style={[styles.itemStyle, { fontWeight: '600' }]}>
            {order.customer.first_name + " " + "left a tip of $" + ((order.charges.reduce((sum, charge) => sum + (charge.tip || 0), 0)) / 100).toFixed(2)}
          </Text>
        )}
      </View>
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
  itemStyle: {
    fontSize: 25,
    color: 'black',
  },
  itemQuantityStyle: {
    fontSize: 25,
    color: 'black',
    fontWeight: 'light',
    fontFamily: 'Inter',
  },
  modifierGroupNameStyle: {
    fontSize: 25,
    color: 'black',
    fontWeight: 'bold',
    fontFamily: 'Inter',
  },
  modifierNameStyle: {
    fontSize: 25,
    color: 'black',
    fontWeight: 'light',
    fontFamily: 'Inter',
  },
  tipContainer: {
    marginLeft: 16,
    marginTop: 4,
  },
  divider: {
    width: '100%',
    height: 3,
    backgroundColor: 'black',
    marginTop: 12,
    marginBottom: 12,
  },
});