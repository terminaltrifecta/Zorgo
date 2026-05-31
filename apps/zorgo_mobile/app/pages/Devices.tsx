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
        <Pressable
            className="py-2 flex-row items-center gap-4"
            onPress={onPress}
        >
            <View
                className={
                    device.active
                        ? "w-4 h-4 rounded-full border-2 border-white/50 bg-green-500"
                        : "w-4 h-4 rounded-full border-2 border-white/25"
                }
            />

            <View className="flex-1 gap-1">
                <Text
                    className="text-white text-xl font-medium"
                    numberOfLines={2}
                >
                    {device.deviceName || `Device ${device.deviceId}`}
                </Text>
                <Text className="text-white text-lg opacity-50">
                    {formatAppSource(device.appSource)}
                </Text>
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
            contentContainerClassName="gap-16 pb-4"
            showsVerticalScrollIndicator={false}
        >
            <View className="gap-2">
                <Text className="text-white text-4xl font-bold">Devices</Text>
                <Text className="text-white text-lg opacity-75">
                    Activate and manage devices for your locations.
                </Text>
            </View>
            <DeviceActivationSection onApproved={loadDevices} />

            <View className="h-[1px] bg-white/10 w-full" />
            <View className="gap-6">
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
