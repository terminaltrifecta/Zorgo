import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { Location } from "@zorgo/universal/interfaces";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import ModalBase from "../menu/ModalBase";
import ToggleSwitch from "../promotions/ToggleSwitch";
import {
    LOCATION_DAYS,
    createDefaultLocation,
    normalizeLocationTimesForDatabase,
    normalizeLocationTimesForInput,
    normalizeTimeForInput,
} from "./locationModalHelpers";

interface LocationModalProps {
    location?: Location;
    franchiseId?: number;
    isNew?: boolean;
    onSaved?: () => void;
}

export function LocationModal({
    location,
    franchiseId,
    isNew = false,
    onSaved,
}: LocationModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);
    const updateLocation = LocationStore((state) => state.updateLocation);
    const createLocation = LocationStore((state) => state.createLocation);
    const deleteLocation = LocationStore((state) => state.deleteLocation);

    const workingLocation = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Partial<Location> | undefined;

    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const locationId = location?.location_id;

    useEffect(() => {
        if (workingLocation) return;
        if (isNew && franchiseId) {
            setWorkingData(createDefaultLocation(franchiseId));
        } else if (location) {
            setWorkingData(normalizeLocationTimesForInput(location));
        }
    }, [workingLocation, location, isNew, franchiseId, setWorkingData]);

    const baseline = useMemo(() => {
        if (isNew && franchiseId) return createDefaultLocation(franchiseId);
        if (location) return normalizeLocationTimesForInput(location);
        return null;
    }, [isNew, franchiseId, location]);

    const isModified = useMemo(() => {
        if (!workingLocation || !baseline) return false;
        return (
            JSON.stringify(workingLocation) !== JSON.stringify(baseline)
        );
    }, [workingLocation, baseline]);

    if (!workingLocation) return null;

    const locationName = workingLocation.name || "";
    const isValid = locationName.trim().length > 0;

    const updateField = <K extends keyof Location>(
        field: K,
        value: Location[K],
    ) => {
        setWorkingData({ ...workingLocation, [field]: value });
    };

    const handleSave = async () => {
        if (!isValid) return;
        try {
            const normalizedLocation = normalizeLocationTimesForDatabase({
                ...workingLocation,
                name: locationName.trim(),
            });

            if (isNew && franchiseId) {
                await createLocation(franchiseId, normalizedLocation);
            } else if (locationId) {
                const { name, address, force_close, ...hours } =
                    normalizedLocation;
                await updateLocation(locationId, {
                    name: locationName.trim(),
                    address,
                    force_close,
                    ...hours,
                });
            }

            onSaved?.();
            goBack();
        } catch (error) {
            console.error("Error saving location:", error);
        }
    };

    const handleDelete = async () => {
        if (!locationId) return;
        if (!confirmDelete) {
            setConfirmDelete(true);
            setDeleteError(null);
            return;
        }

        setDeleting(true);
        setDeleteError(null);
        try {
            await deleteLocation(locationId);
            onSaved?.();
            goBack();
        } catch (error) {
            setDeleteError(
                error instanceof Error
                    ? error.message
                    : "An unknown error occurred.",
            );
            setDeleting(false);
        }
    };

    return (
        <ModalBase
            title={isNew ? "Add New Location" : "Location Settings"}
            description={
                isNew
                    ? "Create a new restaurant location for your franchise."
                    : "Configure your restaurant location details and operating hours."
            }
            isModified={isModified}
            onSave={() => void handleSave()}
            saveDisabled={!isValid}
            onDelete={!isNew && locationId ? () => void handleDelete() : undefined}
            deleteLabel={
                confirmDelete ? "Yes, Delete Location" : "Delete Location"
            }
        >
            <View className="gap-8">
                {confirmDelete ? (
                    <View className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 gap-3">
                        <Text className="text-red-200 font-semibold text-base">
                            Are you sure you want to delete this location? This
                            action cannot be undone.
                        </Text>
                        {deleteError ? (
                            <Text className="text-red-200 text-sm">
                                {deleteError}
                            </Text>
                        ) : null}
                        <Pressable
                            onPress={() => {
                                setConfirmDelete(false);
                                setDeleteError(null);
                            }}
                            disabled={deleting}
                            className="self-start rounded-xl bg-lighterBg/60 px-5 py-3"
                        >
                            <Text className="text-white/80">Cancel</Text>
                        </Pressable>
                    </View>
                ) : null}

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Location Information
                    </Text>

                    <View className="gap-2">
                        <Text className="text-white/60">Location Name *</Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder="e.g., Downtown, Main Street"
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            value={locationName}
                            onChangeText={(name) => updateField("name", name)}
                        />
                    </View>

                    <View className="gap-2">
                        <Text className="text-white/60">Address</Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder="123 Main St, City, State"
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            value={workingLocation.address || ""}
                            onChangeText={(address) =>
                                updateField("address", address)
                            }
                        />
                    </View>
                </View>

                <View className="rounded-2xl border border-white/10 bg-darkerBg/40 p-5 gap-3">
                    <View className="flex-row items-start justify-between gap-4">
                        <View className="flex-1 gap-1">
                            <Text className="text-white text-lg font-bold">
                                Force Close
                            </Text>
                            <Text className="text-white/60 text-base">
                                Temporarily close this location. Orders will not
                                be accepted.
                            </Text>
                        </View>
                        <ToggleSwitch
                            value={Boolean(workingLocation.force_close)}
                            onChange={(force_close) =>
                                updateField("force_close", force_close)
                            }
                        />
                    </View>
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">
                        Operating Hours
                    </Text>

                    {LOCATION_DAYS.map((day) => {
                        const openKey = `${day}_open` as keyof Location;
                        const closeKey = `${day}_close` as keyof Location;
                        const openValue = normalizeTimeForInput(
                            workingLocation[openKey] as string,
                        );
                        const closeValue = normalizeTimeForInput(
                            workingLocation[closeKey] as string,
                        );

                        return (
                            <View
                                key={day}
                                className="gap-3 rounded-xl border border-white/10 bg-lighterBg/60 p-4"
                            >
                                <Text className="font-medium text-white/80 text-lg capitalize">
                                    {day}
                                </Text>
                                <View className="flex-row items-center gap-2 flex-wrap">
                                    <TextInput
                                        className="min-w-[100px] flex-1 rounded-xl bg-primaryBg/60 px-4 py-3 text-white text-base"
                                        placeholder="09:00"
                                        placeholderTextColor="rgba(255,255,255,0.4)"
                                        value={openValue}
                                        onChangeText={(value) =>
                                            updateField(openKey, value as never)
                                        }
                                        autoCapitalize="none"
                                    />
                                    <Text className="text-white/40">to</Text>
                                    <TextInput
                                        className="min-w-[100px] flex-1 rounded-xl bg-primaryBg/60 px-4 py-3 text-white text-base"
                                        placeholder="21:00"
                                        placeholderTextColor="rgba(255,255,255,0.4)"
                                        value={closeValue}
                                        onChangeText={(value) =>
                                            updateField(
                                                closeKey,
                                                value as never,
                                            )
                                        }
                                        autoCapitalize="none"
                                    />
                                </View>
                            </View>
                        );
                    })}
                </View>
            </View>
        </ModalBase>
    );
}
