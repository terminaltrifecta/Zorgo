import React from "react";
import { View, Text, StyleSheet, Pressable, FlatList } from "react-native";
import { useGetStatus, useGetError, useGetPrinters, useGetSelectedPrinters } from "../../native/store/PrinterStore";
import { LocationSelect } from "../../native/components";
import PrinterSummary from "../../native/components/mobile/SettingsPageComponents/PrinterSummary";
import PageTwoColumn from "../../native/components/mobile/SettingsPageComponents/PageTwoCol";
import { PrinterStore } from "../../native/store";

const DevicesSettingsPage = () => {
    const discoveredPrinters = useGetPrinters();
    const selectedPrinters = useGetSelectedPrinters();
    const status = useGetStatus();
    const error = useGetError();

    const onRescan = () => {
        try {
            const state: any = (PrinterStore as any).getState?.();
            if (state?.discoverPrinters) state.discoverPrinters();
            else if ((PrinterStore as any).discoverPrinters) (PrinterStore as any).discoverPrinters();
        } catch { }
    };

    const left = (
        <View>
            <Text style={styles.title}>Devices</Text>
            <FlatList
                data={discoveredPrinters}
                keyExtractor={(p, idx) => p?.connectionSettings?.identifier || p?.information?.model || String(idx)}
                renderItem={({ item }) => {
                    const isSelected = selectedPrinters?.some(
                        (p) => p?.connectionSettings?.identifier === item?.connectionSettings?.identifier
                    );
                    return (
                        <Pressable onPress={() => PrinterStore.setState({ selectedPrinters: [item] })}>
                            <PrinterSummary name={item?.information?.model ?? "Unknown Printer"} connected={!!isSelected} />
                            <Text style={styles.meta}>Type: {item?.connectionSettings?.type}</Text>
                            <Text style={styles.meta}>ID: {item?.connectionSettings?.identifier}</Text>
                        </Pressable>
                    );
                }}
            />
        </View>
    );

    const right = (
        <>

            <LocationSelect name={`Print Status: ${status}`} selected={false} onPress={() => { }} />
            <LocationSelect name={`Error: ${error}`} selected={false} onPress={() => { }} />
        </>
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
    rescanBtn: {
        alignSelf: "flex-start",
        backgroundColor: "rgba(0,0,0,.05)",
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 12,
        marginBottom: 10,
    },
    rescanText: {
        fontWeight: 700,
        color: "rgb(50,50,50)",
    },
    meta: {
        color: "rgb(100,100,100)",
        marginLeft: 14,
        marginBottom: 6,
    },
    subtitle: {
        fontSize: 16,
        color: "rgb(100,100,100)",
    },
});

export default DevicesSettingsPage;


