import React from "react";
import { View, StyleSheet } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import { parseSizeValue } from "../../utils/receiptStyles";

export default function Divider({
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
        color,
        thickness,
        style: dividerStyle,
        width,
        margin,
    } = mergedProps;

    const dividerStyles = {
        width: width || '100%',
        height: parseSizeValue(thickness, 1),
        backgroundColor: color || '#cccccc',
        margin: margin || '8px 0',
    };

    return (
        <View style={styles.container}>
            <View style={[styles.divider, dividerStyles]} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    divider: {
        width: '100%',
    },
});
