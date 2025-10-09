import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseReceiptStyles, parseSizeValue } from "../../utils/receiptStyles";

export default function QrCode({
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
        value,
        size,
        showText,
        text,
        alignment,
    } = mergedProps;

    const textStyle = parseReceiptStyles({ ...mergedProps, textColor: "black" });

    // Parse size value that might come as "100px" from database
    const qrSize = parseSizeValue(size, 100);

    return (
        <View style={[styles.container, { alignItems: alignment === "center" ? "center" : "flex-start" }]}>
            {/* Placeholder for QR Code - in a real implementation you'd use a QR code library */}
            <View style={[styles.qrPlaceholder, { width: qrSize, height: qrSize }]}>
                <Text style={styles.qrText}>QR</Text>
            </View>

            {showText && (
                <Text style={[textStyle, styles.qrLabel]}>
                    {text || "Scan for digital receipt"}
                </Text>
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
    qrPlaceholder: {
        backgroundColor: '#f0f0f0',
        borderWidth: 2,
        borderColor: '#333',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    qrText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
    },
    qrLabel: {
        fontSize: 12,
        textAlign: 'center',
    },
});
