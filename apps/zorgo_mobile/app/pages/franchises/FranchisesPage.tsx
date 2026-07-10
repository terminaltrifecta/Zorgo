import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Hand } from "lucide-react-native";
import { LocationStore } from "@zorgo";
import { supabase } from "@zorgo/universal/utils/supabase";

import { useMobileNav } from "../../navigation/MobileNavContext";

const DEFAULT_FRANCHISE_COLOR = "#9943E9";

export default function FranchisesPage() {
    const franchises = LocationStore((state) => state.franchises);
    const locations = LocationStore((state) => state.locations);
    const exitToAccount = LocationStore((state) => state.exitToAccount);
    const enterFranchise = LocationStore((state) => state.enterFranchise);
    const { goToLocations } = useMobileNav();

    const [brandColors, setBrandColors] = useState<Record<number, string>>({});

    useEffect(() => {
        exitToAccount();
    }, [exitToAccount]);

    useEffect(() => {
        if (franchises.length === 0) return;

        const franchiseIds = franchises.map((f) => f.franchise_id);

        void supabase
            .from("franchise_branding")
            .select("franchise_id, primary_color")
            .in("franchise_id", franchiseIds)
            .then(({ data }) => {
                if (!data) return;
                const colors: Record<number, string> = {};
                for (const row of data) {
                    colors[row.franchise_id] =
                        row.primary_color ?? DEFAULT_FRANCHISE_COLOR;
                }
                setBrandColors(colors);
            });
    }, [franchises]);

    const locationCountByFranchise = useMemo(() => {
        const counts: Record<number, number> = {};
        for (const location of locations) {
            if (location.location_id === 0) continue;
            counts[location.franchise_id] =
                (counts[location.franchise_id] ?? 0) + 1;
        }
        return counts;
    }, [locations]);

    const handleSelectFranchise = (franchiseId: number) => {
        enterFranchise(franchiseId);
        goToLocations();
    };

    return (
        <ScrollView className="flex-1 bg-primaryBg">
            <View className="p-8 gap-8">
                <View className="gap-4 my-8">
                    <View className="flex-row gap-4">
                        <View className="opacity-75">
                            <Hand size={40} color="white" />
                        </View>

                        <Text className="text-white text-4xl font-semibold">
                            Welcome Back
                        </Text>
                    </View>
                    <Text className="text-white text-xl opacity-50">
                        Ready to get to work? Select a franchise to manage.
                    </Text>
                </View>

                {franchises.length === 0 ? (
                    <View className="rounded-2xl bg-lighterBg/40 p-8">
                        <Text className="text-white text-xl opacity-50">
                            No franchises found for your account.
                        </Text>
                    </View>
                ) : (
                    <View className="gap-4">
                        {franchises.map((franchise) => {
                            const locationCount =
                                locationCountByFranchise[
                                    franchise.franchise_id
                                ] ?? 0;

                            return (
                                <Pressable
                                    key={franchise.franchise_id}
                                    onPress={() =>
                                        handleSelectFranchise(
                                            franchise.franchise_id,
                                        )
                                    }
                                    className="gap-2 p-4 rounded-2xl bg-lighterBg pl-6"
                                >
                                    <Text className="text-white text-2xl font-semibold flex-1">
                                        {franchise.name}
                                    </Text>
                                    <Text className="text-white text-xl opacity-50">
                                        {locationCount === 1
                                            ? "1 location"
                                            : `${locationCount} locations`}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}
            </View>
        </ScrollView>
    );
}
