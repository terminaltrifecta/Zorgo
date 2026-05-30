import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { CheckCircle2, ShieldCheck } from "lucide-react-native";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { getLocationDisplayName } from "@zorgo/universal/interfaces";
import type { Location } from "@zorgo/universal/interfaces";
import { Dropdown } from "@/components/ui/Dropdown";
import { approveDeviceActivation } from "@/components/devices/deviceApi";
import { normalizeActivationCode } from "@/components/devices/deviceTypes";

const WORKFLOW_STEPS = [
    "Trigger re-activate device on the POS or kiosk.",
    "Enter the 8-character code shown on the device.",
    "Choose the first location the device should be allowed to access.",
    "Use the device list below to add or remove more locations later.",
] as const;

const WORKFLOW_NOTES = [
    "Activation codes expire after 15 minutes.",
    "You can only manage devices for locations you already have access to.",
    "The first approved location becomes the device home location and cannot be removed here.",
    "Additional locations are normal permission grants for the device auth user.",
] as const;

interface DeviceActivationSectionProps {
    onApproved?: () => void | Promise<void>;
}

export function DeviceActivationSection({
    onApproved,
}: DeviceActivationSectionProps) {
    const allLocations = LocationStore((state) => state.locations);
    const selectedLocation = LocationStore((state) => state.selectedLocation);

    const availableLocations = useMemo(
        () => allLocations.filter((location) => location.location_id > 0),
        [allLocations],
    );

    const [activationCode, setActivationCode] = useState("");
    const [activationLocation, setActivationLocation] = useState<
        Location | undefined
    >(undefined);
    const [activationStatus, setActivationStatus] = useState<
        "idle" | "submitting" | "success" | "error"
    >("idle");
    const [activationMessage, setActivationMessage] = useState("");

    useEffect(() => {
        if (activationLocation) {
            return;
        }

        if (selectedLocation?.location_id && selectedLocation.location_id > 0) {
            const match = availableLocations.find(
                (location) =>
                    location.location_id === selectedLocation.location_id,
            );
            if (match) {
                setActivationLocation(match);
                return;
            }
        }

        if (availableLocations[0]) {
            setActivationLocation(availableLocations[0]);
        }
    }, [activationLocation, availableLocations, selectedLocation]);

    const handleApprove = async () => {
        const normalizedCode = normalizeActivationCode(activationCode);
        if (!normalizedCode) {
            setActivationStatus("error");
            setActivationMessage(
                "Enter the activation code shown on the POS or kiosk.",
            );
            return;
        }

        if (!activationLocation) {
            setActivationStatus("error");
            setActivationMessage(
                "Select a location this device should be allowed to access.",
            );
            return;
        }

        setActivationStatus("submitting");
        setActivationMessage("");

        try {
            await approveDeviceActivation(
                normalizedCode,
                activationLocation.location_id,
            );

            setActivationStatus("success");
            setActivationMessage(
                `Device approved with access to ${getLocationDisplayName(activationLocation)}. The device should finish activation on its own.`,
            );
            setActivationCode("");
            await onApproved?.();
        } catch (error) {
            setActivationStatus("error");
            setActivationMessage(
                error instanceof Error ? error.message : "Approval failed",
            );
        }
    };

    const approveDisabled =
        activationStatus === "submitting" || availableLocations.length === 0;

    return (
        <View className="gap-6">
            <View className="gap-1">
                <Text className="text-2xl font-semibold tracking-tight text-white">
                    Activate Device
                </Text>
                <Text className="text-white/60 text-base">
                    Link a device and give it access to your locations.
                </Text>
            </View>

            <View className="rounded-2xl gap-5 p-4 bg-lighterBg">
                <View className="flex-row items-center gap-3">
                    <CheckCircle2 color="rgba(255,255,255,0.85)" size={20} />
                    <Text className="text-white text-xl font-semibold">
                        How to Activate
                    </Text>
                </View>

                <View className="gap-3">
                    {WORKFLOW_STEPS.map((step, index) => (
                        <Text key={step} className="text-white/65 text-lg">
                            {index + 1}. {step}
                        </Text>
                    ))}
                    <Text className="text-white/65 font-medium text-lg mt-4">
                        Activation codes expire after 15 minutes. The first
                        approved location becomes the device home location and
                        cannot be removed here. Additional locations are normal
                        permission grants for the device auth user.
                    </Text>
                </View>
            </View>

            <View className="gap-5">
                <View className="gap-2">
                    <Text className="text-white/70 text-sm font-medium">
                        Activation code
                    </Text>
                    <TextInput
                        className="w-full rounded-xl border-2 border-transparent bg-lighterBg p-4 text-lg font-semibold tracking-[0.2em] text-white uppercase"
                        placeholder="AB12CD34"
                        placeholderTextColor="rgba(255,255,255,0.25)"
                        value={activationCode}
                        onChangeText={(value) =>
                            setActivationCode(normalizeActivationCode(value))
                        }
                        autoCapitalize="characters"
                        autoCorrect={false}
                        spellCheck={false}
                    />
                </View>

                <View className="gap-2">
                    <Text className="text-white/70 text-sm font-medium">
                        Grant access to location
                    </Text>
                    <Dropdown<Location>
                        selected={activationLocation}
                        setSelected={setActivationLocation}
                        isSelected={(option) =>
                            option.location_id ===
                            activationLocation?.location_id
                        }
                        getLabel={getLocationDisplayName}
                        options={availableLocations}
                    />
                </View>

                <Pressable
                    className={`w-full rounded-full px-5 py-3 items-center ${
                        approveDisabled ? "bg-white/20" : "bg-white"
                    }`}
                    onPress={() => void handleApprove()}
                    disabled={approveDisabled}
                >
                    <Text
                        className={`text-lg font-semibold ${
                            approveDisabled ? "text-white/50" : "text-primaryBg"
                        }`}
                    >
                        {activationStatus === "submitting"
                            ? "Approving..."
                            : "Approve Device"}
                    </Text>
                </Pressable>

                {activationMessage ? (
                    <View
                        className={`rounded-2xl border px-4 py-3 ${
                            activationStatus === "success"
                                ? "border-emerald-400/40 bg-emerald-500/10"
                                : "border-red-400/40 bg-red-500/10"
                        }`}
                    >
                        <Text
                            className={`text-sm ${
                                activationStatus === "success"
                                    ? "text-emerald-100"
                                    : "text-red-100"
                            }`}
                        >
                            {activationMessage}
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
}
