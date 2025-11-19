import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useGetPrinterDPI, useSetPrinterDPI, useGetReceiptTemplates } from "../../native/store/PrinterStore";
import { Receipt } from "../../native/components";
import SettingsTextInput from "../../native/components/mobile/SettingsPageComponents/SettingsTextInput";
import PageTwoColumn from "../../native/components/mobile/SettingsPageComponents/PageTwoCol";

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
                onValueChange={(v: string) => {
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

    return <PageTwoColumn left={left} right={right} />;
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


