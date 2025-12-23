import React from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { PrinterStore } from "@zorgo/native/store";
import {
    useGetPrinters,
    useGetSelectedPrinters,
    useGetStatus,
    useGetError,
    useGetPrinterDPI,
    useSetPrinterDPI,
    useGetReceiptTemplates
} from "@zorgo/native/store/PrinterStore";
import Receipt from "@zorgo/native/components/Receipt";

const PrinterSummary = ({ name, connected }: { name: string, connected: boolean }) => (
    <View className={`flex flex-row items-center justify-between p-4 rounded-lg mb-2 ${connected ? "bg-zirple-200" : "bg-gray-200"}`}>
        <Text className={`text-xl font-bold ${connected ? "text-white" : "text-gray-700"}`}>{name}</Text>
        <Text className={`${connected ? "text-white" : "text-gray-500"}`}>{connected ? "Connected" : "Disconnected"}</Text>
    </View>
);

const PrinterSettingsPage = () => {
    const discoveredPrinters = useGetPrinters();
    const selectedPrinters = useGetSelectedPrinters();
    const status = useGetStatus();
    const error = useGetError();

    const printerDPI = useGetPrinterDPI();
    const setPrinterDPI = useSetPrinterDPI;
    const receiptTemplates = useGetReceiptTemplates();

    const onRescan = () => {
        try {
            PrinterStore.getState().discoverPrinters();
        } catch (e) {
            console.error("Failed to discover printers", e);
        }
    };

    const togglePrinter = (printer: any) => {
        PrinterStore.setState({ selectedPrinters: [printer] });
    };

    return (
        <View className="flex flex-col gap-8 pb-20">
            {/* Printers Section */}
            <View>
                <Text className="text-5xl font-bold text-fontColor mb-4">Printers</Text>
                <View className="flex flex-row gap-4 mb-4">
                     <Pressable onPress={onRescan} className="bg-gray-400 p-4 rounded-xl self-start">
                        <Text className="text-white text-xl font-bold">Rescan Printers</Text>
                     </Pressable>
                </View>

                {discoveredPrinters.length === 0 ? (
                    <Text className="text-xl text-gray-500">No printers found.</Text>
                ) : (
                    discoveredPrinters.map((item: any, idx: number) => {
                        const isSelected = selectedPrinters?.some(
                            (p: any) => p?.connectionSettings?.identifier === item?.connectionSettings?.identifier
                        );
                        const name = item?.information?.model || item?.connectionSettings?.identifier || "Unknown Printer";
                        return (
                            <Pressable key={idx} onPress={() => togglePrinter(item)}>
                                <PrinterSummary name={name} connected={!!isSelected} />
                                <Text className="text-gray-500 ml-4 mb-2">Type: {item?.connectionSettings?.type} | ID: {item?.connectionSettings?.identifier}</Text>
                            </Pressable>
                        )
                    })
                )}

                <View className="mt-4">
                     <Text className="text-xl text-gray-600">Status: {status}</Text>
                     {error && <Text className="text-xl text-red-500">Error: {error}</Text>}
                </View>
            </View>

            {/* Receipt Settings Section */}
            <View className="mt-8 border-t border-gray-300 pt-8">
                <Text className="text-5xl font-bold text-fontColor mb-4">Receipt Settings</Text>

                <View className="mb-8">
                    <Text className="text-2xl font-bold text-fontColor mb-2">Receipt DPI</Text>
                    <TextInput
                        className="bg-gray-200 p-4 rounded-xl text-xl text-fontColor w-32"
                        keyboardType="numeric"
                        defaultValue={printerDPI.toString()}
                        onChangeText={(v) => {
                            const dpi = Number(v);
                            if (!isNaN(dpi)) setPrinterDPI(dpi);
                        }}
                    />
                </View>

                <View>
                    <Text className="text-2xl font-bold text-fontColor mb-4">Receipt Preview</Text>
                    <Text className="text-lg text-gray-500 mb-4">After printing your first receipt of the day, an example receipt will be displayed here.</Text>
                    {receiptTemplates?.length > 0 ? (
                         <View className="border border-gray-300 p-4 bg-white rounded-xl">
                            <Receipt receiptTemplate={receiptTemplates[0]} />
                        </View>
                    ) : (
                        <View className="p-8 bg-gray-100 rounded-xl items-center">
                            <Text className="text-xl text-gray-500">No receipt templates available.</Text>
                        </View>
                    )}
                </View>
            </View>
        </View>
    );
};

export default PrinterSettingsPage;
