import React from "react";
import { View, Text, StyleSheet } from "react-native";
import PageTwoCol from "../components/settings/PageTwoCol";
import SettingsTextInput from "../components/SettingsTextInput";
import { Receipt, useGetPrinterDPI, useSetPrinterDPI, useGetReceiptTemplates } from "@zorgo/shared";

const ReceiptsSettingsPage = () => {
    const printerDPI = useGetPrinterDPI();
    const setPrinterDPI = useSetPrinterDPI;
    const receiptTemplates = useGetReceiptTemplates();

    const left = (
        <View>
            <Text style={styles.title}>Receipts</Text>
            <SettingsTextInput
                name={"Receipt Dots per Inch"}
                keyboardType="numeric"
                detail={printerDPI.toString()}
                onValueChange={(v) => {
                    const dpi = Number(v) || 0;
                    setPrinterDPI(dpi);
                }}
            />
        </View>
    );

    const right = (
        <View>
            <Text style={styles.subtitle}>-After printing your first receipt of the day, an example receipt will be displayed.</Text>
            {receiptTemplates?.length ? (
                <View style={{ padding: 20 }}>
                    <Receipt receiptTemplate={receiptTemplates[0]} />
                </View>
            ) : (
                <Text style={styles.subtitle}>No receipt templates available.</Text>
            )}
        </View>
    );

    return <PageTwoCol left={left} right={right} />;
};

const styles = StyleSheet.create({
    title: {
        fontSize: 24,
        fontWeight: 700,
        color: "rgb(50,50,50)",
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 18,
        color: "rgb(100,100,100)",
    },
});

export default ReceiptsSettingsPage;


