import { useCallback, useEffect, useState } from "react";
import {
    View,
    Text,
    ScrollView,
    ActivityIndicator,
    Pressable,
} from "react-native";
import SessionStore from "@zorgo/native/store/SessionStore";
import { fetchManagedDevices } from "@/components/devices/deviceApi";
import { openDeviceModal } from "@/components/devices/deviceModalHelpers";
import {
    formatAppSource,
    type ManagedDevice,
} from "@/components/devices/deviceTypes";
import { RefreshCw } from "lucide-react-native";
import { DeviceActivationSection } from "@/components/devices/DeviceActivationSection";
import { theme } from "../../constants/theme";

function DeviceListRow({
    device,
    onPress,
}: {
    device: ManagedDevice;
    onPress: () => void;
}) {
    return (
        <Pressable className="bg-lighterBg rounded-2xl p-6" onPress={onPress}>
            <View className="flex-row flex-wrap items-center justify-between gap-3">
                <Text className="text-white text-xl font-medium flex-shrink">
                    {device.deviceName || `Device ${device.deviceId}`}
                </Text>
                <View className="flex-row items-center gap-3">
                    <Text className="text-white text-lg bg-lightestBg px-4 py-1 rounded-full font-medium">
                        {formatAppSource(device.appSource)}
                    </Text>
                    <Text
                        className={`text-white text-lg px-4 py-1 rounded-full font-medium ${
                            device.active ? "bg-emerald-500/50" : "bg-white/10"
                        }`}
                    >
                        {device.active ? "Active" : "Inactive"}
                    </Text>
                </View>
            </View>
        </Pressable>
    );
}

export default function DevicesPage() {
    const user = SessionStore((state) => state.user);

    const [devices, setDevices] = useState<ManagedDevice[]>([]);
    const [devicesStatus, setDevicesStatus] = useState<
        "idle" | "loading" | "ready" | "error"
    >("idle");
    const [devicesMessage, setDevicesMessage] = useState("");

    const loadDevices = useCallback(async () => {
        setDevicesStatus("loading");
        setDevicesMessage("");

        try {
            const nextDevices = await fetchManagedDevices();
            setDevices(nextDevices);
            setDevicesStatus("ready");
        } catch (error) {
            setDevices([]);
            setDevicesStatus("error");
            setDevicesMessage(
                error instanceof Error
                    ? error.message
                    : "Failed to load devices",
            );
        }
    }, []);

    useEffect(() => {
        if (!user) {
            return;
        }

        void loadDevices();
    }, [user, loadDevices]);

    const openDevice = useCallback(
        (device: ManagedDevice) => {
            openDeviceModal(device, { onChanged: loadDevices });
        },
        [loadDevices],
    );

    const isLoading = devicesStatus === "loading" && devices.length === 0;
    const isEmpty = devicesStatus !== "loading" && devices.length === 0;

    return (
        <ScrollView
            className="flex-1"
            contentContainerClassName="gap-10 pb-4"
            showsVerticalScrollIndicator={false}
        >
            <DeviceActivationSection onApproved={loadDevices} />

            <View className="gap-6 mt-16">
                <View className="gap-1">
                    <Text className="text-2xl font-semibold tracking-tight text-white">
                        Managed devices
                    </Text>
                    <Text className="text-white/60 text-base">
                        Tap to manage location access.
                    </Text>
                </View>

                <Pressable
                    className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                    onPress={() => void loadDevices()}
                    disabled={devicesStatus === "loading"}
                    style={{
                        opacity: devicesStatus === "loading" ? 0.7 : 1,
                    }}
                >
                    <RefreshCw
                        color="black"
                        strokeWidth={2}
                        width={25}
                        height={25}
                    />
                    <Text className="text-primaryBg text-xl font-semibold">
                        {devicesStatus === "loading"
                            ? "Refreshing..."
                            : "Refresh"}
                    </Text>
                </Pressable>
            </View>

            {devicesMessage ? (
                <View className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3">
                    <Text className="text-red-100 text-sm">
                        {devicesMessage}
                    </Text>
                </View>
            ) : null}

            {devicesStatus === "error" && !devicesMessage ? (
                <View className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3">
                    <Text className="text-red-100 text-sm">
                        Failed to load devices.
                    </Text>
                </View>
            ) : null}

            {isLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={theme.white} size="large" />
                </View>
            ) : (
                <View className="flex-1 gap-8">
                    {isEmpty ? (
                        <View className="rounded-2xl border border-dashed border-faintWhite bg-darkerBg/60 p-6">
                            <Text className="text-white/60 text-base">
                                No approved device-auth devices are visible for
                                your current location access yet.
                            </Text>
                        </View>
                    ) : (
                        devices.map((device) => (
                            <DeviceListRow
                                key={device.deviceId}
                                device={device}
                                onPress={() => openDevice(device)}
                            />
                        ))
                    )}
                </View>
            )}
        </ScrollView>
    );
}
