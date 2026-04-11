import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { StripeStore as useStripeStore } from "@zorgo/native/store";
import { Reader } from "@stripe/stripe-terminal-react-native";
import { useTerminal } from "@zorgo/native/utils/stripeContext";
import { Restart, Xmark } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

const ReaderSettingsPage = () => {
    const terminal = useTerminal();
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    if (!terminal) {
        return (
            <View className="flex-1 justify-center items-center">
                <Text className="text-[rgb(75,75,100)] text-xl">
                    Loading Terminal...
                </Text>
            </View>
        );
    }

    const readers = useStripeStore((state) => state.readers);
    const connectedReader = useStripeStore((state) => state.connectedReader);
    const connectToReader = useStripeStore((state) => state.connectToReader);
    const disconnectReader = useStripeStore((state) => state.disconnectReader);
    const rebootReader = useStripeStore((state) => state.rebootReader);
    const discoverReaders = useStripeStore((state) => state.discoverReaders);
    const state = useStripeStore((state) => state.state);
    const error = useStripeStore((state) => state.error);
    const lastEvent = useStripeStore((state) => state.lastEvent);
    const isConnecting = useStripeStore((state) => state.isConnecting);
    const activeDiscoveryMethod = useStripeStore((state) => state.activeDiscoveryMethod);
    const connectionStatus = useStripeStore((state) => state.connectionStatus);
    const lastConnectedReaderSerial = useStripeStore((state) => state.lastConnectedReaderSerial);
    const diagnostics = useStripeStore((state) => state.readerDiagnostics);
    const clearReaderDiagnostics = useStripeStore((state) => state.clearReaderDiagnostics);

    const isDiscovering = state === "discovering";

    return (
        <View className="flex flex-col w-full gap-4">
            <Text className="text-white text-4xl font-bold">Card Reader</Text>

            {/* Connection Status */}
            <View className="flex flex-row items-center gap-2 mb-4">
                <View
                    className={`w-3 h-3 rounded-full ${connectedReader ? "bg-green-500" : "bg-red-500"
                        }`}
                />
                <Text className="text-[rgb(75,75,100)] text-lg">
                    {connectedReader ? "Connected" : "Not Connected"}
                </Text>
            </View>

            <View className="bg-[#EBEBEB] rounded-xl p-4 gap-2">
                <Text className="text-[rgb(75,75,100)] text-xl font-bold">
                    Live Diagnostics
                </Text>
                <DiagnosticRow label="Store state" value={state ?? "unknown"} />
                <DiagnosticRow label="SDK status" value={connectionStatus ?? "unknown"} />
                <DiagnosticRow label="Active discovery" value={activeDiscoveryMethod ?? "none"} />
                <DiagnosticRow label="Connecting" value={isConnecting ? "yes" : "no"} />
                <DiagnosticRow label="Last store event" value={lastEvent ?? "none"} />
                <DiagnosticRow
                    label="Last known reader"
                    value={lastConnectedReaderSerial ?? "none"}
                />
                {error ? (
                    <View className="mt-2 rounded-lg bg-[#FFD9D6] p-3">
                        <Text className="text-[#7A1F17] font-semibold">Current error</Text>
                        <Text className="text-[#7A1F17] mt-1">{error}</Text>
                    </View>
                ) : null}
            </View>

            {/* Action Buttons */}
            <View className="w-full flex flex-row items-center gap-4 mb-6">
                <TouchableOpacity
                    onPress={() =>
                        discoverReaders(terminal, {
                            initiatedByUser: true,
                            source: "reader_settings_page",
                        })
                    }
                    className="flex-1 p-4 rounded-xl"
                    style={{
                        backgroundColor: isDiscovering ? "#d1d5db" : primaryColor,
                    }}
                    activeOpacity={0.85}
                    disabled={isDiscovering}
                >
                    <Text
                        className="text-xl font-bold text-center"
                        style={{ color: isDiscovering ? "#000" : primaryText }}
                    >
                        {isDiscovering ? "Discovering..." : "Discover Readers"}
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={clearReaderDiagnostics}
                    className="px-4 py-4 rounded-xl bg-[#EBEBEB]"
                    activeOpacity={0.85}
                >
                    <Text className="text-[rgb(75,75,100)] font-semibold">Clear Log</Text>
                </TouchableOpacity>
            </View>

            {/* Available Readers */}
            <View className="flex flex-col gap-4">
                <Text className="text-[rgb(75,75,100)] text-2xl font-bold">
                    Available Readers
                </Text>
                <View className="flex flex-col gap-3">
                    {readers.length > 0 ? (
                        readers.map((item, index) =>
                            connectedReader?.serialNumber ===
                                item.serialNumber ? (
                                <SelectedReader
                                    key={"selected-" + index}
                                    reader={item}
                                    onDisconnect={() =>
                                        disconnectReader(terminal)
                                    }
                                    onReboot={() => rebootReader(terminal)}
                                />
                            ) : (
                                <ReaderComponent
                                    key={"available-" + index}
                                    reader={item}
                                    onSelect={() =>
                                        connectToReader(item, terminal)
                                    }
                                />
                            ),
                        )
                    ) : (
                        <View className="p-6 bg-[#EBEBEB] rounded-xl">
                            <Text className="text-[rgba(75,75,100,0.5)] text-lg text-center">
                                No readers found. Tap "Discover Readers" to
                                search.
                            </Text>
                        </View>
                    )}
                </View>
            </View>

            <View className="flex flex-col gap-3">
                <Text className="text-[rgb(75,75,100)] text-2xl font-bold">
                    Recent Reader Events
                </Text>
                {diagnostics.length > 0 ? (
                    diagnostics.slice(0, 12).map((entry, index) => (
                        <View
                            key={`${entry.timestamp}-${entry.event}-${index}`}
                            className="rounded-xl bg-[#EBEBEB] p-4"
                        >
                            <View className="flex flex-row justify-between items-center gap-3">
                                <Text className="text-[rgb(75,75,100)] font-bold">
                                    {entry.event}
                                </Text>
                                <Text className={diagnosticLevelClass(entry.level)}>
                                    {entry.level.toUpperCase()}
                                </Text>
                            </View>
                            <Text className="text-[rgb(75,75,100)] mt-2">
                                {entry.detail}
                            </Text>
                            <Text className="text-[rgba(75,75,100,0.6)] text-sm mt-2">
                                {new Date(entry.timestamp).toLocaleString()}
                            </Text>
                            {entry.context && Object.keys(entry.context).length > 0 ? (
                                <View className="mt-3 gap-1">
                                    {Object.entries(entry.context).map(([key, value]) => (
                                        <Text
                                            key={key}
                                            className="text-[rgba(75,75,100,0.7)] text-sm"
                                        >
                                            {key}: {String(value)}
                                        </Text>
                                    ))}
                                </View>
                            ) : null}
                        </View>
                    ))
                ) : (
                    <View className="p-6 bg-[#EBEBEB] rounded-xl">
                        <Text className="text-[rgba(75,75,100,0.5)] text-lg text-center">
                            No reader diagnostics yet.
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );
};

const DiagnosticRow = ({ label, value }: { label: string; value: string }) => (
    <View className="flex flex-row justify-between gap-4">
        <Text className="text-[rgba(75,75,100,0.7)]">{label}</Text>
        <Text className="text-[rgb(75,75,100)] font-semibold flex-1 text-right">
            {value}
        </Text>
    </View>
);

function diagnosticLevelClass(level: "info" | "warn" | "error") {
    if (level === "error") return "text-[#B42318] font-bold";
    if (level === "warn") return "text-[#B54708] font-bold";
    return "text-[#027A48] font-bold";
}

const ReaderComponent = ({
    reader,
    onSelect,
}: {
    reader: Reader.Type;
    onSelect: () => void;
}) => {
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);

    return (
        <TouchableOpacity
            onPress={onSelect}
            className="w-full p-4 rounded-xl bg-[#EBEBEB] flex flex-row items-center justify-between"
            activeOpacity={0.85}
        >
            <View>
                <Text className="text-[rgb(75,75,100)] text-xl font-bold">
                    {reader.deviceType || "Unknown Device"}
                </Text>
                {reader.serialNumber && (
                    <Text className="text-[rgba(75,75,100,0.6)] text-sm">
                        SN: {reader.serialNumber}
                    </Text>
                )}
            </View>
            <Text style={{ color: primaryColor }} className="font-semibold">
                Connect
            </Text>
        </TouchableOpacity>
    );
};

const SelectedReader = ({
    reader,
    onDisconnect,
    onReboot,
}: {
    reader: Reader.Type;
    onDisconnect: () => void;
    onReboot: () => void;
}) => {
    const updateProgress = useStripeStore((state) => state.updateProgress)
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    return (
        <View
            className="rounded-xl p-4 w-full flex flex-row items-center justify-between"
            style={{ backgroundColor: primaryColor }}
        >
            <View>
                <Text className="text-xl font-bold" style={{ color: primaryText }}>
                    {reader.deviceType || "Unknown Device"}
                </Text>
                {reader.batteryLevel !== undefined &&
                    reader.batteryLevel !== null && (
                        <Text style={{ color: primaryText }} className="opacity-75">
                            Battery: {(reader.batteryLevel * 100).toFixed(0)}%
                        </Text>
                    )}
                {reader.serialNumber && (
                    <Text style={{ color: primaryText }} className="opacity-75 text-sm">
                        SN: {reader.serialNumber}
                    </Text>
                )}
                {updateProgress! > 0 && (
                    <Text style={{ color: primaryText }} className="opacity-75 text-sm">
                        Update Progress: {(updateProgress! * 100).toFixed(0) + "% Complete..."}
                    </Text>
                )}
            </View>

            <View className="flex flex-row items-center gap-2">
                <TouchableOpacity
                    onPress={onReboot}
                    className="w-12 h-12 justify-center items-center rounded-xl bg-white/20"
                    activeOpacity={0.85}
                >
                    <Restart
                        color={primaryText}
                        strokeWidth={2}
                        width={20}
                        height={20}
                    />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={onDisconnect}
                    className="w-12 h-12 justify-center items-center rounded-xl bg-white/20"
                    activeOpacity={0.85}
                >
                    <Xmark color={primaryText} width={24} height={24} />
                </TouchableOpacity>
            </View>
        </View>
    );
};

export default ReaderSettingsPage;
