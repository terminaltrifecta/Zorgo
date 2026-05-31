import { useCallback, useEffect, useState } from "react";
import { formFieldFullWidthClassName } from "@/components/ui/inputStyles";
import {
    View,
    Text,
    TextInput,
    ScrollView,
    Pressable,
    ActivityIndicator,
} from "react-native";
import LocationStore from "@zorgo/universal/store/LocationStore";
import FranchiseDesignStore from "@zorgo/universal/store/FranchiseDesignStore";
import { getLocationDisplayName } from "@zorgo/universal/interfaces";
import type { Location } from "@zorgo/universal/interfaces";
import { theme } from "../../constants/theme";
import { ColorPicker } from "@/components/ui/ColorPicker";
import { Check, MapPin, Plus } from "lucide-react-native";
import {
    openLocationModal,
    openNewLocationModal,
} from "@/components/menu/MenuModalMounter";
import { usePageReady } from "@/components/PageNavigation";

export default function FranchisePage() {
    const franchiseId = LocationStore((state) => state.franchiseId);
    const franchise = LocationStore(
        (state) =>
            state.franchises.find(
                (f) => f.franchise_id === state.franchiseId,
            ) ?? null,
    );
    const getFranchises = LocationStore((state) => state.getFranchises);
    const getLocationsByFranchise = LocationStore(
        (state) => state.getLocationsByFranchise,
    );
    const updateFranchise = LocationStore((state) => state.updateFranchise);

    const fetchDesignForFranchise = FranchiseDesignStore(
        (state) => state.fetchDesignForFranchise,
    );
    const updateDesign = FranchiseDesignStore((state) => state.updateDesign);
    const getDesign = FranchiseDesignStore((state) => state.getDesign);

    const [franchiseName, setFranchiseName] = useState("");
    const [primaryColor, setPrimaryColor] = useState("#6636BF");
    const [accentColor, setAccentColor] = useState("#9943E9");
    const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
    const [hasChanges, setHasChanges] = useState(false);
    const [saving, setSaving] = useState(false);
    const [designLoading, setDesignLoading] = useState(() =>
        Boolean(franchiseId),
    );
    const [locations, setLocations] = useState<Location[]>([]);
    const [locationsLoading, setLocationsLoading] = useState(() =>
        Boolean(franchiseId),
    );

    usePageReady(designLoading || locationsLoading);

    const refreshLocations = useCallback(async () => {
        if (!franchiseId) return;
        setLocationsLoading(true);
        try {
            const franchiseLocations =
                await getLocationsByFranchise(franchiseId);
            setLocations(franchiseLocations ?? []);
        } catch (error) {
            console.error("Error loading locations:", error);
        } finally {
            setLocationsLoading(false);
        }
    }, [franchiseId, getLocationsByFranchise]);

    useEffect(() => {
        if (!franchiseId) {
            setDesignLoading(false);
            setLocationsLoading(false);
            return;
        }

        let cancelled = false;
        setDesignLoading(true);
        setLocationsLoading(true);

        Promise.all([
            getFranchises(),
            fetchDesignForFranchise(franchiseId),
            getLocationsByFranchise(franchiseId),
        ])
            .then(([, , franchiseLocations]) => {
                if (!cancelled) setLocations(franchiseLocations ?? []);
            })
            .catch(console.error)
            .finally(() => {
                if (!cancelled) {
                    setDesignLoading(false);
                    setLocationsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [
        franchiseId,
        getFranchises,
        fetchDesignForFranchise,
        getLocationsByFranchise,
    ]);

    useEffect(() => {
        if (!franchise) return;
        setFranchiseName(franchise.name || "");
        const design = getDesign(franchiseId || 0);
        if (design) {
            setPrimaryColor(design.primary_color);
            setAccentColor(design.accent_color);
            setBackgroundColor(design.background_color);
        }
        setHasChanges(false);
    }, [franchise, franchiseId, getDesign]);

    useEffect(() => {
        if (!franchise) return;
        const design = getDesign(franchiseId || 0);
        const nameChanged = franchiseName !== (franchise.name || "");
        const colorsChanged = design
            ? primaryColor !== design.primary_color ||
              accentColor !== design.accent_color ||
              backgroundColor !== design.background_color
            : primaryColor !== "#6636BF" ||
              accentColor !== "#9943E9" ||
              backgroundColor !== "#FFFFFF";

        setHasChanges(nameChanged || colorsChanged);
    }, [
        franchise,
        franchiseName,
        primaryColor,
        accentColor,
        backgroundColor,
        franchiseId,
        getDesign,
    ]);

    const handleSave = async () => {
        if (!hasChanges || !franchiseId) return;
        setSaving(true);
        try {
            if (franchiseName !== (franchise?.name || "")) {
                await updateFranchise(franchiseId, { name: franchiseName });
            }

            await updateDesign(franchiseId, {
                primary_color: primaryColor,
                accent_color: accentColor,
                background_color: backgroundColor,
            });

            await getFranchises();
            await fetchDesignForFranchise(franchiseId);
        } catch (error) {
            console.error("Error saving franchise branding:", error);
        } finally {
            setSaving(false);
        }
    };

    if (!franchiseId) {
        return (
            <Text className="text-white/60 text-lg">
                Select a franchise on the Account tab to manage branding.
            </Text>
        );
    }

    if (!franchise) {
        return (
            <View className="flex-1 items-center justify-center">
                <ActivityIndicator color={theme.white} size="large" />
            </View>
        );
    }

    return (
        <ScrollView
            className="flex-1"
            contentContainerClassName="gap-8 pb-4"
            showsVerticalScrollIndicator={false}
        >
            <View className="gap-2">
                <Text className="text-white text-4xl font-bold">Franchise</Text>
                <Text className="text-white text-lg opacity-75">
                    Manage your franchise details, brand colors, and locations.
                </Text>
            </View>
            <View className="h-[1px] bg-white/10 w-full" />
            {/* Branding details */}
            <View className="gap-6">
                <Text className="text-2xl font-semibold tracking-tight text-white">
                    Branding Details
                </Text>

                <View className="gap-2">
                    <Text className="text-xl text-white/60">
                        Franchise Name
                    </Text>
                    <TextInput
                        value={franchiseName}
                        onChangeText={setFranchiseName}
                        placeholder="Enter franchise name"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        className={formFieldFullWidthClassName}
                    />
                </View>

                {designLoading ? (
                    <Text className="text-white/60 text-sm">
                        Loading design...
                    </Text>
                ) : (
                    <ColorPicker
                        label="Brand Color"
                        value={primaryColor}
                        onChange={setPrimaryColor}
                    />
                )}

                {hasChanges ? (
                    <Pressable
                        className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                        onPress={() => void handleSave()}
                        disabled={saving}
                        style={{ opacity: saving ? 0.7 : 1 }}
                    >
                        <Check
                            color="black"
                            strokeWidth={2}
                            width={25}
                            height={25}
                        />
                        <Text className="text-primaryBg text-xl font-semibold">
                            {saving ? "Saving..." : "Save Changes"}
                        </Text>
                    </Pressable>
                ) : null}
            </View>

            <View className="h-[1px] bg-white/10 w-full" />

            {/* Locations */}
            <View className="gap-6">
                <Text className="text-2xl font-semibold tracking-tight text-white">
                    Locations
                </Text>

                <Pressable
                    className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                    onPress={() =>
                        franchiseId &&
                        openNewLocationModal(
                            franchiseId,
                            () => void refreshLocations(),
                        )
                    }
                >
                    <Plus
                        color="black"
                        strokeWidth={2}
                        width={25}
                        height={25}
                    />
                    <Text className="text-primaryBg text-xl font-semibold">
                        Add Location
                    </Text>
                </Pressable>

                {locationsLoading ? (
                    <ActivityIndicator color={theme.white} size="small" />
                ) : !locations || locations.length === 0 ? (
                    <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 gap-4">
                        <View className="flex-row items-center gap-3">
                            <MapPin
                                size={20}
                                color="rgba(255,255,255,0.5)"
                                strokeWidth={2}
                            />
                            <Text className="font-semibold text-white/70 text-lg">
                                No locations found.
                            </Text>
                        </View>
                        <Text className="text-white/60">
                            Create your first location to start configuring
                            hours and status.
                        </Text>
                        <Pressable
                            className="self-start flex-row items-center gap-2 bg-white rounded-full px-5 py-3"
                            onPress={() =>
                                franchiseId &&
                                openNewLocationModal(
                                    franchiseId,
                                    () => void refreshLocations(),
                                )
                            }
                        >
                            <Plus
                                color="black"
                                strokeWidth={2}
                                width={20}
                                height={20}
                            />
                            <Text className="text-primaryBg font-semibold text-base">
                                Add Your First Location
                            </Text>
                        </Pressable>
                    </View>
                ) : (
                    <View className="gap-8">
                        {locations.map((location) => {
                            if (!location?.location_id) return null;
                            return (
                                <LocationCard
                                    key={location.location_id}
                                    location={location}
                                    onPress={() =>
                                        openLocationModal(
                                            location,
                                            () => void refreshLocations(),
                                        )
                                    }
                                />
                            );
                        })}
                    </View>
                )}
            </View>
        </ScrollView>
    );
}

function LocationCard({
    location,
    onPress,
}: {
    location: Location;
    onPress: () => void;
}) {
    const isOpen = !location.force_close;

    return (
        <Pressable
            onPress={onPress}
            className="py-2 flex-row items-center gap-4"
        >
            <View
                className={
                    isOpen
                        ? "w-4 h-4 rounded-full border-2 border-white/50 bg-green-500"
                        : "w-4 h-4 rounded-full border-2 border-white/25"
                }
            />

            <View className="flex-1 gap-1">
                <Text
                    className="text-white text-xl font-medium"
                    numberOfLines={2}
                >
                    {getLocationDisplayName(location)}
                </Text>
                {location.address ? (
                    <Text className="text-white text-lg opacity-50">
                        {location.address}
                    </Text>
                ) : null}
            </View>
        </Pressable>
    );
}
