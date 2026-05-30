import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Plus } from "lucide-react-native";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { getLocationDisplayName } from "@zorgo/universal/interfaces";
import type { Location } from "@zorgo/universal/interfaces";
import { Dropdown } from "@/components/ui/Dropdown";
import ModalBase from "@/components/menu/ModalBase";
import {
    fetchManagedDevices,
    grantDeviceAccess,
    revokeDeviceAccess,
} from "@/components/devices/deviceApi";
import {
    formatAppSource,
    formatLastSeen,
    type ManagedDevice,
} from "@/components/devices/deviceTypes";

interface DeviceModalProps {
    device: ManagedDevice;
    onChanged?: () => void | Promise<void>;
}

export function DeviceModal({ device: initialDevice, onChanged }: DeviceModalProps) {
    const allLocations = LocationStore((state) => state.locations);

    const availableLocations = useMemo(
        () => allLocations.filter((location) => location.location_id > 0),
        [allLocations],
    );

    const [device, setDevice] = useState(initialDevice);
    const [draftLocationId, setDraftLocationId] = useState<number | null>(null);
    const [actionKey, setActionKey] = useState<string | null>(null);
    const [message, setMessage] = useState("");

    useEffect(() => {
        setDevice(initialDevice);
    }, [initialDevice]);

    const homeLocationId = device.homeLocation?.location_id ?? null;

    const availableGrantLocations = useMemo(
        () =>
            availableLocations.filter(
                (location) =>
                    !device.accessLocations.some(
                        (accessLocation) =>
                            accessLocation.location_id === location.location_id,
                    ),
            ),
        [availableLocations, device.accessLocations],
    );

    useEffect(() => {
        if (draftLocationId != null) {
            const stillValid = availableGrantLocations.some(
                (location) => location.location_id === draftLocationId,
            );
            if (stillValid) {
                return;
            }
        }

        setDraftLocationId(availableGrantLocations[0]?.location_id ?? null);
    }, [availableGrantLocations, draftLocationId]);

    const selectedGrantLocation = useMemo(() => {
        if (draftLocationId) {
            const match = availableGrantLocations.find(
                (location) => location.location_id === draftLocationId,
            );
            if (match) return match;
        }
        return availableGrantLocations[0] ?? undefined;
    }, [availableGrantLocations, draftLocationId]);

    const refreshDevice = useCallback(async () => {
        const devices = await fetchManagedDevices();
        const updated = devices.find((entry) => entry.deviceId === device.deviceId);
        if (updated) {
            setDevice(updated);
        }
        await onChanged?.();
    }, [device.deviceId, onChanged]);

    const handleGrantAccess = async () => {
        const locationId = draftLocationId;
        if (!locationId) {
            setMessage("Choose a location to grant.");
            return;
        }

        setActionKey(`grant-${device.deviceId}`);
        setMessage("");

        try {
            await grantDeviceAccess(device.deviceId, locationId);
            await refreshDevice();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Grant failed",
            );
        } finally {
            setActionKey(null);
        }
    };

    const handleRevokeAccess = async (locationId: number) => {
        setActionKey(`revoke-${device.deviceId}-${locationId}`);
        setMessage("");

        try {
            await revokeDeviceAccess(device.deviceId, locationId);
            await refreshDevice();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Revoke failed",
            );
        } finally {
            setActionKey(null);
        }
    };

    const grantBusy = actionKey === `grant-${device.deviceId}`;
    const title = device.deviceName || `Device ${device.deviceId}`;
    const description = `${formatAppSource(device.appSource)} · ${device.active ? "Active" : "Inactive"}`;

    return (
        <ModalBase
            title={title}
            description={description}
            onSave={() => {}}
        >
            {message ? (
                <View className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3">
                    <Text className="text-red-100 text-sm">{message}</Text>
                </View>
            ) : null}

            <View className="gap-4">
                <Text className="text-white text-xl font-medium opacity-50">
                    Accessible locations
                </Text>

                {device.accessLocations.length === 0 ? (
                    <Text className="text-white/50 text-lg">
                        No location access configured yet.
                    </Text>
                ) : (
                    device.accessLocations.map((location) => {
                        const isHome =
                            location.location_id === homeLocationId;
                        const revokeKey = `revoke-${device.deviceId}-${location.location_id}`;
                        const revokeBusy = actionKey === revokeKey;

                        return (
                            <View
                                key={location.location_id}
                                className="flex-row items-center justify-between p-4 px-6 rounded-xl bg-lighterBg"
                            >
                                <Text className="text-white text-lg flex-1 mr-3">
                                    {location.name}
                                </Text>
                                {isHome ? (
                                    <Text className="text-white text-lg font-medium opacity-50">
                                        Home
                                    </Text>
                                ) : (
                                    <Pressable
                                        onPress={() =>
                                            void handleRevokeAccess(
                                                location.location_id,
                                            )
                                        }
                                        disabled={revokeBusy}
                                        hitSlop={8}
                                    >
                                        <Text
                                            className={`text-lg font-medium text-red-400 ${
                                                revokeBusy ? "opacity-40" : ""
                                            }`}
                                        >
                                            {revokeBusy
                                                ? "Removing..."
                                                : "Remove"}
                                        </Text>
                                    </Pressable>
                                )}
                            </View>
                        );
                    })
                )}
            </View>

            <View className="gap-3">
                <Text className="text-white text-xl font-medium opacity-50">
                    Add location
                </Text>

                {availableGrantLocations.length > 0 ? (
                    <View className="flex-row items-center gap-3">
                        <View className="flex-1">
                            <Dropdown<Location>
                                selected={selectedGrantLocation}
                                setSelected={(location) =>
                                    setDraftLocationId(location.location_id)
                                }
                                isSelected={(option) =>
                                    option.location_id ===
                                    selectedGrantLocation?.location_id
                                }
                                getLabel={getLocationDisplayName}
                                options={availableGrantLocations}
                            />
                        </View>
                        <Pressable
                            className={`rounded-full bg-lightestBg p-2 ${
                                grantBusy ? "opacity-50" : ""
                            }`}
                            onPress={() => void handleGrantAccess()}
                            disabled={grantBusy || !selectedGrantLocation}
                        >
                            <Plus color="white" size={22} strokeWidth={2.5} />
                        </Pressable>
                    </View>
                ) : (
                    <Text className="text-white/45 text-base">
                        No additional locations available within your access.
                    </Text>
                )}
            </View>

            <View className="gap-3">
                <Text className="text-white text-xl font-medium opacity-50">
                    Device details
                </Text>

                <View className="gap-3 bg-lighterBg rounded-2xl p-4">
                    <View className="flex-row gap-2">
                        <Text className="text-white text-lg opacity-40 font-semibold">
                            Device ID:
                        </Text>
                        <Text className="text-white text-lg opacity-75 flex-1">
                            {device.deviceId}
                        </Text>
                    </View>

                    <View className="flex-row gap-2">
                        <Text className="text-white text-lg opacity-40 font-semibold">
                            Last seen:
                        </Text>
                        <Text className="text-white text-lg opacity-75 flex-1">
                            {formatLastSeen(device.lastSeen)}
                        </Text>
                    </View>

                    <View className="flex-row gap-2">
                        <Text className="text-white text-lg opacity-40 font-semibold">
                            Email:
                        </Text>
                        <Text
                            className="text-white text-lg opacity-75 flex-1"
                            numberOfLines={2}
                        >
                            {`device-${device.deviceId}@zorgotech.internal`}
                        </Text>
                    </View>
                </View>
            </View>
        </ModalBase>
    );
}
