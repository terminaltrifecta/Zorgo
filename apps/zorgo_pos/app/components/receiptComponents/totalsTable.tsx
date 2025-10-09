import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles } from "../../utils/receiptStyles";

export default function TotalsTable({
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
        showSubtotal,
        showTax,
        showTotal,
        subtotal,
        tax,
        total,
        taxRate,
        alignment,
    } = mergedProps;

    const textStyle = parseReceiptStyles({ ...mergedProps, textColor: "black" });

    // Calculate totals from order if not provided in props
    const calculatedSubtotal = subtotal || (order.items || []).reduce((sum: number, item: any) => {
        return sum + ((item.price || 0) * (item.quantity || 1));
    }, 0);

    const calculatedTax = tax || (taxRate ? calculatedSubtotal * (taxRate / 100) : 0);
    const calculatedTotal = total || (calculatedSubtotal + calculatedTax);

    return (
        <View style={[styles.container, { alignItems: alignment === "center" ? "center" : "flex-end" }]}>
            {showSubtotal && (
                <View style={styles.row}>
                    <Text style={[textStyle, styles.label]}>Subtotal: </Text>
                    <Text style={[textStyle, styles.value]}>${calculatedSubtotal.toFixed(2)}</Text>
                </View>
            )}

            {showTax && (
                <View style={styles.row}>
                    <Text style={[textStyle, styles.label]}>Tax: </Text>
                    <Text style={[textStyle, styles.value]}>${calculatedTax.toFixed(2)}</Text>
                </View>
            )}

            {showTotal && (
                <View style={[styles.row, styles.totalRow]}>
                    <Text style={[textStyle, styles.totalLabel]}>Total: </Text>
                    <Text style={[textStyle, styles.totalValue]}>${calculatedTotal.toFixed(2)}</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    totalRow: {
        borderTopWidth: 1,
        borderTopColor: '#cccccc',
        paddingTop: 4,
        marginTop: 4,
    },
    label: {
        fontSize: 14,
    },
    value: {
        fontSize: 14,
        fontWeight: 'bold',
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    totalValue: {
        fontSize: 16,
        fontWeight: 'bold',
    },
});
