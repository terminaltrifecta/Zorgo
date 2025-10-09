import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles } from "../../utils/receiptStyles";

export default function PaymentMethod({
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
        method,
        cardType,
        last4,
        showLast4,
        alignment,
    } = mergedProps;

    const textStyle = parseReceiptStyles({ ...mergedProps, textColor: "black" });

    return (
        <View style={[styles.container, { alignItems: alignment === "center" ? "center" : "flex-start" }]}>
            <Text style={textStyle}>
                {method || "Credit Card"}
                {showLast4 && last4 && ` ending in ${last4}`}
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
