import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    ScrollView,
    TouchableOpacity,
} from "react-native";
import usePrintStore, {
    useGetPrinters,
    useGetPrinterAssignments,
    useGetPrinterProfiles,
    useGetPrinterRouting,
    useGetConnectedPrinterIds,
    useGetScannedBluetoothPrinters,
    setPrinterRolesForId,
    setPrinterProfile,
    setRoutingRoles,
    printTest,
    type PrinterProfile,
    type PrinterRole,
} from "@zorgo/native/store/PrinterStore";
import { openReceiptPreviewModal } from "../../../components/ModalMounter";
import ListSelect from "./ListSelect";
import { Refresh } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

// --- Sub-components ---

function getPrinterId(printer: any): string {
    return String(printer?.connectionSettings?.identifier || "");
}

function getPrinterLabel(printer: any): string {
    const name = printer?.information?.model
        || printer?.connectionSettings?.identifier
        || "Unknown Printer";
    const type = printer?.connectionSettings?.type || "Unknown";
    const id = printer?.connectionSettings?.identifier || "N/A";
    return `${name} (${type} • ${id})`;
}

interface PrinterListItemProps {
    printer: any;
    isConnected: boolean;
    onConnect: () => void;
    onDisconnect: () => void;
}

const PrinterListItem = ({ printer, isConnected, onConnect, onDisconnect }: PrinterListItemProps) => {
    const id = getPrinterId(printer);
    const model = printer?.information?.model || "Unknown Printer";
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    return (
        <View className="border-2 border-faintWhite rounded-xl p-4 flex flex-row justify-between items-center">
            <View>
                <Text className="text-white text-lg font-semibold">{model}</Text>
                <Text className="text-white opacity-50 text-sm">{id}</Text>
            </View>
            <TouchableOpacity
                onPress={isConnected ? onDisconnect : onConnect}
                activeOpacity={0.85}
                className="px-4 py-2 rounded-xl border-2 border-faintWhite"
                style={isConnected ? { backgroundColor: primaryColor } : undefined}
            >
                <Text
                    className={`font-semibold ${isConnected ? "" : "text-white"}`}
                    style={isConnected ? { color: primaryText } : undefined}
                >
                    {isConnected ? "Connected" : "Connect"}
                </Text>
            </TouchableOpacity>
        </View>
    );
};

interface ProfileFieldProps {
    label: string;
    value: number;
    onSave: (value: number) => void;
}

const ProfileField = ({ label, value, onSave }: ProfileFieldProps) => (
    <View className="flex flex-row gap-3 items-center">
        <Text className="text-white opacity-70 w-28">{label}</Text>
        <TextInput
            className="p-2 px-4 rounded-xl text-lg text-white w-32 border-2 border-faintWhite"
            keyboardType="numeric"
            defaultValue={String(value)}
            onEndEditing={(e) => {
                const parsed = Number(e.nativeEvent.text);
                if (!Number.isNaN(parsed) && parsed > 0) onSave(parsed);
            }}
        />
    </View>
);

interface PrinterConfigCardProps {
    printer: any;
    assignments: { register: string[]; kitchen: string[] };
    profile: PrinterProfile;
    onDisconnect: () => void;
}

const PrinterConfigCard = ({ printer, assignments, profile, onDisconnect }: PrinterConfigCardProps) => {
    const id = getPrinterId(printer);
    const model = printer?.information?.model || "Unknown";
    const roles = [
        assignments.register.includes(id) ? "register" : null,
        assignments.kitchen.includes(id) ? "kitchen" : null,
    ].filter(Boolean).join(", ");

    return (
        <View className="border-2 border-faintWhite rounded-xl p-4 flex flex-col gap-3">
            <View className="flex flex-row justify-between items-start">
                <View>
                    <Text className="text-white text-lg font-semibold">{model}</Text>
                    <Text className="text-white opacity-50 text-sm">
                        {id}{roles ? ` • ${roles}` : " • unassigned"}
                    </Text>
                </View>
                <TouchableOpacity
                    onPress={onDisconnect}
                    activeOpacity={0.85}
                    className="border-2 border-faintWhite rounded-xl px-3 py-2"
                >
                    <Text className="text-white">Disconnect</Text>
                </TouchableOpacity>
            </View>

            <ProfileField
                label="DPI"
                value={profile.dpi}
                onSave={(v) => setPrinterProfile(id, { dpi: v })}
            />
            <ProfileField
                label="Width (px)"
                value={profile.receiptWidth}
                onSave={(v) => setPrinterProfile(id, { receiptWidth: v })}
            />
            <ProfileField
                label="Width (mm)"
                value={profile.widthMm}
                onSave={(v) => setPrinterProfile(id, { widthMm: v })}
            />
            <ProfileField
                label="Scale"
                value={profile.imageScale}
                onSave={(v) => setPrinterProfile(id, { imageScale: v })}
            />
        </View>
    );
};

// --- Main component ---

const PrinterSettingsPage = () => {
    const [testPrinting, setTestPrinting] = useState(false);
    const [testPrintError, setTestPrintError] = useState<string | null>(null);

    const handleTestPrint = async () => {
        setTestPrinting(true);
        setTestPrintError(null);
        try {
            await printTest();
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Test print failed";
            setTestPrintError(message);
        } finally {
            setTestPrinting(false);
        }
    };

    const discoveredPrinters = useGetPrinters();
    const assignments = useGetPrinterAssignments();
    const printerProfiles = useGetPrinterProfiles();
    const printerRouting = useGetPrinterRouting();
    const connectedPrinterIds = useGetConnectedPrinterIds();
    const scannedBluetoothPrinters = useGetScannedBluetoothPrinters();
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const discoverPrinters = usePrintStore((state) => state.discoverStarPrinters);
    const scanAndroidBluetooth = usePrintStore((state) => state.scanAndroidBluetoothPrinters);
    const addBluetoothPrinter = usePrintStore((state) => state.addBluetoothPrinterByAddress);
    const connectPrinter = usePrintStore((state) => state.connectPrinterById);
    const disconnectPrinter = usePrintStore((state) => state.disconnectPrinterById);
    const getPrinterProfile = usePrintStore((state) => state.getPrinterProfile);

    const routingRoleOptions: PrinterRole[] = ["register", "kitchen", "drawer"];

    const connectedPrinters = discoveredPrinters.filter((p: any) =>
        connectedPrinterIds.includes(getPrinterId(p)),
    );

    return (
        <ScrollView contentContainerClassName="flex flex-col gap-12 pb-20">
            {/* Title + Printer List */}
            <View className="flex flex-col gap-4">
                <Text className="text-4xl font-bold text-white">Printers</Text>

                <View className="flex flex-col gap-2">
                    {discoveredPrinters.map((p: any) => {
                        const id = getPrinterId(p);
                        return (
                            <PrinterListItem
                                key={id}
                                printer={p}
                                isConnected={connectedPrinterIds.includes(id)}
                                onConnect={() =>
                                    connectPrinter(id).catch((e) =>
                                        console.error("Connect failed", e),
                                    )
                                }
                                onDisconnect={() => disconnectPrinter(id)}
                            />
                        );
                    })}

                    {discoveredPrinters.length === 0 && (
                        <View className="p-6 rounded-xl border-2 border-faintWhite">
                            <Text className="text-white opacity-50 text-center">
                                No printers found.
                            </Text>
                        </View>
                    )}
                </View>

                <View className="flex flex-row gap-4">
                    <TouchableOpacity
                        onPress={() => discoverPrinters().catch(console.error)}
                        activeOpacity={0.85}
                        className="flex flex-row items-center gap-2 opacity-75"
                    >
                        <Refresh color="white" strokeWidth={2} width={18} height={18} />
                        <Text className="text-white text-lg">Rescan</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => scanAndroidBluetooth().catch(console.error)}
                        activeOpacity={0.85}
                        className="flex flex-row items-center gap-2 opacity-75"
                    >
                        <Refresh color="white" strokeWidth={2} width={18} height={18} />
                        <Text className="text-white text-lg">Scan Bluetooth</Text>
                    </TouchableOpacity>
                </View>

                {scannedBluetoothPrinters.length > 0 && (
                    <View className="flex flex-col gap-2">
                        <Text className="text-white opacity-75 text-lg font-semibold">
                            Unpaired Bluetooth Devices
                        </Text>
                        {scannedBluetoothPrinters.map((d: any) => (
                            <TouchableOpacity
                                key={String(d.address)}
                                onPress={() =>
                                    addBluetoothPrinter(
                                        String(d.address),
                                        String(d.name || "Bluetooth Printer"),
                                    )
                                }
                                activeOpacity={0.85}
                                className="border-2 border-faintWhite rounded-xl p-3"
                            >
                                <Text className="text-white text-lg">
                                    {String(d.name || "Unknown Device")}
                                </Text>
                                <Text className="text-white opacity-50 text-sm">
                                    {String(d.address)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Role Assignment */}
            {discoveredPrinters.length > 0 && (
                <View className="flex flex-col gap-6">
                    <Text className="text-2xl font-bold text-white">Role Assignment</Text>

                    <View className="flex flex-col gap-2">
                        <Text className="text-white opacity-75 text-lg font-semibold">
                            Register Printers
                        </Text>
                        <ListSelect
                            itemNames={discoveredPrinters.map(getPrinterLabel)}
                            itemFunctions={discoveredPrinters.map((p: any) => () => {
                                const id = getPrinterId(p);
                                setPrinterRolesForId(id, [
                                    ...(assignments.register.includes(id) ? [] : ["register" as const]),
                                    ...(assignments.kitchen.includes(id) ? ["kitchen" as const] : []),
                                ]);
                            })}
                            selectedItems={discoveredPrinters
                                .map((p: any, i: number) =>
                                    assignments.register.includes(getPrinterId(p)) ? i : -1,
                                )
                                .filter((v: number) => v >= 0)}
                            selectedTerm="Register"
                        />
                    </View>

                    <View className="flex flex-col gap-2">
                        <Text className="text-white opacity-75 text-lg font-semibold">
                            Kitchen Printers
                        </Text>
                        <ListSelect
                            itemNames={discoveredPrinters.map(getPrinterLabel)}
                            itemFunctions={discoveredPrinters.map((p: any) => () => {
                                const id = getPrinterId(p);
                                setPrinterRolesForId(id, [
                                    ...(assignments.register.includes(id) ? ["register" as const] : []),
                                    ...(assignments.kitchen.includes(id) ? [] : ["kitchen" as const]),
                                ]);
                            })}
                            selectedItems={discoveredPrinters
                                .map((p: any, i: number) =>
                                    assignments.kitchen.includes(getPrinterId(p)) ? i : -1,
                                )
                                .filter((v: number) => v >= 0)}
                            selectedTerm="Kitchen"
                        />
                    </View>

                    <View className="flex flex-col gap-2">
                        <Text className="text-white opacity-75 text-lg font-semibold">
                            Drawer Printer
                        </Text>
                        <ListSelect
                            itemNames={discoveredPrinters.map(getPrinterLabel)}
                            itemFunctions={discoveredPrinters.map((p: any) => () => {
                                const id = getPrinterId(p);
                                setPrinterRolesForId(id, [
                                    ...(assignments.register.includes(id) ? ["register" as const] : []),
                                    ...(assignments.kitchen.includes(id) ? ["kitchen" as const] : []),
                                    ...(assignments.drawer.includes(id) ? [] : ["drawer" as const]),
                                ]);
                            })}
                            selectedItems={discoveredPrinters
                                .map((p: any, i: number) =>
                                    assignments.drawer.includes(getPrinterId(p)) ? i : -1,
                                )
                                .filter((v: number) => v >= 0)}
                            selectedTerm="Drawer"
                        />
                    </View>
                </View>
            )}

            {/* Routing */}
            <View className="flex flex-col gap-4">
                <Text className="text-2xl font-bold text-white">Print Routing</Text>
                <View className="flex flex-col gap-2">
                    <Text className="text-white opacity-75 text-lg">Auto-Print Jobs</Text>
                    <ListSelect
                        itemNames={routingRoleOptions}
                        itemFunctions={routingRoleOptions.map((role) => () => {
                            const currentRoles = printerRouting.autoPrintRoles || [];
                            const nextRoles = currentRoles.includes(role)
                                ? currentRoles.filter((r) => r !== role)
                                : [...currentRoles, role];
                            setRoutingRoles("autoPrintRoles", nextRoles);
                        })}
                        selectedItems={routingRoleOptions
                            .map((role, i) => (printerRouting.autoPrintRoles.includes(role) ? i : -1))
                            .filter((v) => v >= 0)}
                        selectedTerm="Enabled"
                    />
                </View>
                <View className="flex flex-col gap-2">
                    <Text className="text-white opacity-75 text-lg">Manual Print Jobs</Text>
                    <ListSelect
                        itemNames={routingRoleOptions}
                        itemFunctions={routingRoleOptions.map((role) => () => {
                            const currentRoles = printerRouting.manualPrintRoles || [];
                            const nextRoles = currentRoles.includes(role)
                                ? currentRoles.filter((r) => r !== role)
                                : [...currentRoles, role];
                            setRoutingRoles("manualPrintRoles", nextRoles);
                        })}
                        selectedItems={routingRoleOptions
                            .map((role, i) => (printerRouting.manualPrintRoles.includes(role) ? i : -1))
                            .filter((v) => v >= 0)}
                        selectedTerm="Enabled"
                    />
                </View>
            </View>

            {/* Per-printer config (connected only) */}
            {connectedPrinters.length > 0 && (
                <View className="flex flex-col gap-4">
                    <Text className="text-2xl font-bold text-white">Printer Config</Text>
                    {connectedPrinters.map((p: any) => {
                        const id = getPrinterId(p);
                        return (
                            <PrinterConfigCard
                                key={id}
                                printer={p}
                                assignments={assignments}
                                profile={printerProfiles[id] || getPrinterProfile(id)}
                                onDisconnect={() => disconnectPrinter(id)}
                            />
                        );
                    })}
                </View>
            )}

            {/* Receipt Preview */}
            <View className="flex flex-col gap-4">
                <Text className="text-2xl font-bold text-white">Receipt</Text>
                <TouchableOpacity
                    onPress={openReceiptPreviewModal}
                    activeOpacity={0.85}
                    className="p-4 rounded-xl w-[160px]"
                    style={{
                        elevation: 10,
                        backgroundColor: primaryColor,
                    }}
                >
                    <Text
                        className="text-lg font-bold text-center"
                        style={{
                            color: primaryText,
                        }}
                    >
                        Preview Receipt
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={handleTestPrint}
                    disabled={testPrinting}
                    activeOpacity={0.85}
                    className="border-2 border-faintWhite rounded-xl px-3 py-4 w-[160px] items-center justify-center"
                    style={{ opacity: testPrinting ? 0.55 : 1 }}
                >
                    <Text className="text-white text-lg font-semibold text-center">
                        {testPrinting ? "Printing..." : "Test Print"}
                    </Text>
                </TouchableOpacity>
                {testPrintError ? (
                    <Text className="text-red-400 text-sm max-w-[280px]">{testPrintError}</Text>
                ) : null}
            </View>
        </ScrollView>
    );
};

export default PrinterSettingsPage;
