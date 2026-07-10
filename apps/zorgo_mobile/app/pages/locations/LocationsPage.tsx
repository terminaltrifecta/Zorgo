import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ChevronRight, MapPin } from "lucide-react-native";
import { getLocationDisplayName, LocationStore } from "@zorgo";

import { useMobileNav } from "../../navigation/MobileNavContext";

export default function LocationsPage() {
    const franchiseId = LocationStore((state) => state.franchiseId);
    const locations = LocationStore((state) => state.locations);
    const franchises = LocationStore((state) => state.franchises);
    const exitToFranchise = LocationStore((state) => state.exitToFranchise);
    const exitToAccount = LocationStore((state) => state.exitToAccount);
    const enterLocation = LocationStore((state) => state.enterLocation);
    const { goToFranchises, goToConfigureLocation } = useMobileNav();

    const franchise = franchises.find((f) => f.franchise_id === franchiseId);

    useEffect(() => {
        exitToFranchise();
    }, [exitToFranchise]);

    useEffect(() => {
        if (!franchiseId && franchises.length > 0) {
            exitToAccount();
            goToFranchises();
        }
    }, [franchiseId, franchises.length, exitToAccount, goToFranchises]);

    const franchiseLocations = useMemo(() => {
        return locations.filter(
            (loc) => loc.franchise_id === franchiseId && loc.location_id !== 0,
        );
    }, [locations, franchiseId]);

    const handleSelectLocation = (locationId: number) => {
        const location = franchiseLocations.find(
            (loc) => loc.location_id === locationId,
        );
        if (!location) return;
        enterLocation(location);
        goToConfigureLocation();
    };

    return (
        <ScrollView className="flex-1 bg-primaryBg">
            <View className="p-8 gap-8">
                <View className="gap-4 my-8">
                    <View className="flex-row gap-4">
                        <View className="opacity-75">
                            <MapPin size={40} color="white" />
                        </View>

                        <Text className="text-white text-4xl font-semibold">
                            Manage Locations
                        </Text>
                    </View>
                    <Text className="text-white text-xl opacity-50">
                        {franchise
                            ? `Select a location under ${franchise.name}.`
                            : "Select a location to manage."}
                    </Text>
                </View>

                {franchiseLocations.length === 0 ? (
                    <View className="rounded-2xl bg-lighterBg/40 p-8">
                        <Text className="text-white text-xl opacity-50">
                            No locations yet for this franchise.
                        </Text>
                    </View>
                ) : (
                    <View className="gap-4">
                        {franchiseLocations.map((location) => (
                            <Pressable
                                key={location.location_id}
                                onPress={() =>
                                    handleSelectLocation(location.location_id)
                                }
                                className="gap-2 p-4 rounded-2xl bg-lighterBg pl-6"
                            >
                                <Text className="text-white text-2xl font-semibold">
                                    {getLocationDisplayName(location)}
                                </Text>
                                {location.address ? (
                                    <Text className="text-white text-xl opacity-50">
                                        {location.address}
                                    </Text>
                                ) : null}
                            </Pressable>
                        ))}
                    </View>
                )}
            </View>
        </ScrollView>
    );
}
