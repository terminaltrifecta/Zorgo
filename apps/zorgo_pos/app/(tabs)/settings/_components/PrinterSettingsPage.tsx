import React, { useEffect } from "react";
import {
    View,
    Text,
    Pressable,
    TextInput,
    ScrollView,
    TouchableOpacity,
} from "react-native";
import { PrinterStore } from "@zorgo/native/store";
import usePrintStore, {
    useGetPrinters,
    useGetSelectedPrinters,
    useGetStatus,
    useGetError,
    useGetPrinterDPI,
    useSetPrinterDPI,
    useGetReceiptWidth,
    useSetReceiptWidth,
} from "@zorgo/native/store/PrinterStore";
import { openReceiptPreviewModal } from "../../../components/ModalMounter";
import ListSelect from "./ListSelect";
import { Refresh, Xmark } from "iconoir-react-native";

const RECEIPT_WIDTH_PRESETS = [
    { label: "Narrow", value: 200 },
    { label: "Normal", value: 300 },
    { label: "Wide", value: 400 },
] as const;

const PrinterSettingsPage = () => {
    const discoveredPrinters = useGetPrinters();
    const selectedPrinters = useGetSelectedPrinters();
    const status = useGetStatus();
    const error = useGetError();

    const printerDPI = useGetPrinterDPI();
    const setPrinterDPI = useSetPrinterDPI;
    const receiptWidth = useGetReceiptWidth();
    const setReceiptWidth = useSetReceiptWidth;

    useEffect(() => {
        const matchesPreset = RECEIPT_WIDTH_PRESETS.some(
            (p) => p.value === receiptWidth,
        );
        if (matchesPreset) return;

        // If a previously-saved custom value exists, normalize to nearest preset.
        const nearest = RECEIPT_WIDTH_PRESETS.reduce((best, cur) => {
            const bestDiff = Math.abs(best.value - receiptWidth);
            const curDiff = Math.abs(cur.value - receiptWidth);
            return curDiff < bestDiff ? cur : best;
        }, RECEIPT_WIDTH_PRESETS[1]); // default "Normal"

        setReceiptWidth(nearest.value);
    }, [receiptWidth, setReceiptWidth]);

    const discoverPrinters = usePrintStore(
        (state) => state.discoverStarPrinters,
    );

    const onRescan = () => {
        try {
            discoverPrinters();
        } catch (e) {
            console.error("Failed to discover printers", e);
        }
    };

    const togglePrinter = (printer: any) => {
        const isCurrentlySelected =
            PrinterStore.getState().selectedPrinters.some(
                (p: any) =>
                    p?.connectionSettings?.identifier ===
                    printer?.connectionSettings?.identifier,
            );
        PrinterStore.setState({
            selectedPrinters: isCurrentlySelected ? [] : [printer],
        });
    };

    return (
        <ScrollView contentContainerClassName="flex flex-col gap-12 pb-20">
            <View>
                <Text className="text-4xl font-bold text-white mb-8">
                    Printers
                </Text>

                {discoveredPrinters.length != 0 && (
                    <ListSelect
                        itemNames={discoveredPrinters.map((p: any) => {
                            const name =
                                p?.information?.model ||
                                p?.connectionSettings?.identifier ||
                                "Unknown Printer";
                            const type =
                                p?.connectionSettings?.type || "Unknown";
                            const id =
                                p?.connectionSettings?.identifier || "N/A";
                            return `${name} (${type} • ${id})`;
                        })}
                        itemFunctions={discoveredPrinters.map(
                            (p: any) => () => togglePrinter(p),
                        )}
                        selectedItem={Math.max(
                            -1,
                            discoveredPrinters.findIndex((p: any) =>
                                selectedPrinters?.some(
                                    (sp: any) =>
                                        sp?.connectionSettings?.identifier ===
                                        p?.connectionSettings?.identifier,
                                ),
                            ),
                        )}
                        selectedTerm="Selected"
                    />
                )}

                {/*
                <View className="mt-4">
                    <Text className="text-xl" style={{ color: BLACK_75 }}>
                        Status: {status}
                    </Text>
                    {error && (
                        <Text className="text-xl text-red-500">
                            Error: {error}
                        </Text>
                    )}
                </View>*/}
                <Pressable
                    onPress={onRescan}
                    className="self-start flex flex-row items-center gap-2 opacity-75 py-2"
                >
                    <Refresh
                        color={"white"}
                        strokeWidth={2}
                        width={20}
                        height={20}
                    />
                    <Text className="text-white text-xl">
                        {discoveredPrinters.length === 0
                            ? "Click to rescan. No printers found."
                            : "Click to rescan."}
                    </Text>
                </Pressable>
            </View>

            <View>
                <Text className="text-xl font-semibold text-white opacity-75 mb-2">
                    Receipt DPI
                </Text>
                <TextInput
                    className="p-3 px-6 rounded-xl text-xl text-white w-32 border-2 border-faintWhite"
                    keyboardType="numeric"
                    defaultValue={printerDPI.toString()}
                    onChangeText={(v) => {
                        const dpi = Number(v);
                        if (!isNaN(dpi)) setPrinterDPI(dpi);
                    }}
                />
            </View>

            <View>
                <Text className="text-xl font-semibold text-white mb-4 opacity-75">
                    Receipt Width
                </Text>

                <ListSelect
                    itemNames={RECEIPT_WIDTH_PRESETS.map(
                        (p) => `${p.label} (${p.value}px)`,
                    )}
                    itemFunctions={RECEIPT_WIDTH_PRESETS.map(
                        (preset) => () => setReceiptWidth(preset.value),
                    )}
                    selectedItem={Math.max(
                        0,
                        RECEIPT_WIDTH_PRESETS.findIndex(
                            (p) => p.value === receiptWidth,
                        ),
                    )}
                    selectedTerm="Selected"
                />
            </View>

            <View>
                <Text className="text-xl font-semibold text-white opacity-75 mb-4">
                    Receipt Preview
                </Text>

                <TouchableOpacity
                    onPress={() => {
                        openReceiptPreviewModal();
                    }}
                >
                    <View
                        className="bg-primary p-2 rounded-xl border-2 border-faintWhite w-[160px]"
                        style={{ elevation: 10 }}
                    >
                        <Text className="text-primaryText text-xl font-bold text-center">
                            Preview Receipt
                        </Text>
                    </View>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};

export default PrinterSettingsPage;
