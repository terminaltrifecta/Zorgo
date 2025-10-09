import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles, parseSizeValue } from "../../utils/receiptStyles";

export default function PromotionalMessage({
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
        message,
        backgroundColor,
        alignment,
        padding,
    } = mergedProps;

    const textStyle = parseReceiptStyles({ ...mergedProps, textColor: "black" });

    return (
        <View style={[styles.container, { alignItems: alignment === "center" ? "center" : "flex-start" }]}>
            <View style={[
                styles.messageContainer,
                {
                    backgroundColor: backgroundColor || '#f0f9ff',
                    padding: parseSizeValue(padding, 8),
                }
            ]}>
                <Text style={[textStyle, styles.messageText]}>
                    {message || "Thank you for your business!"}
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    messageContainer: {
        borderRadius: 4,
        width: '100%',
    },
    messageText: {
        fontSize: 12,
        textAlign: 'center',
    },
});
