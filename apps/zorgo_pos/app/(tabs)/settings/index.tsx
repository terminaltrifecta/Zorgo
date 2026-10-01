import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    View,
    Text,
    Pressable,
    Image,
    StyleSheet,
    ScrollView,
} from "react-native";
import BackButton from "../../components/BackButton";
import AccountSettingsPage from "./_components/AccountSettingsPage";
import LocationSettingsPage from "./_components/LocationSettingsPage";
import PrinterSettingsPage from "./_components/PrinterSettingsPage/PrinterSettingsPage";

import {
    User,
    MapPin,
    Printer,
    SettingsProfiles,
    Shop,
} from "iconoir-react-native";
import { LocationStore } from "@zorgo/universal/store";
import { SessionStore } from "@zorgo/native/store";
import PreferencesSettingsPage from "./_components/PreferencesSettingsPage";
import StoreStatusSettingsPage from "./_components/StoreStatusSettingsPage";

type SettingsPageId = string;

const SETTINGS_PAGES: {
    id: SettingsPageId;
    label: string;
    icon: () => React.ReactElement;
    component: React.FC;
}[] = [
        {
            id: "status",
            label: "Store Status",
            icon: () => (
                <Shop color={"white"} strokeWidth={2} width={24} height={24} />
            ),
            component: StoreStatusSettingsPage,
        },
        {
            id: "preferences",
            label: "Preferences",
            icon: () => (
                <SettingsProfiles color={"white"} strokeWidth={2} width={24} height={24} />
            ),
            component: PreferencesSettingsPage,
        },
        {
            id: "account",
            label: "Account",
            icon: () => (
                <User color={"white"} strokeWidth={2} width={24} height={24} />
            ),
            component: AccountSettingsPage,
        },
        {
            id: "location",
            label: "Location",
            icon: () => (
                <MapPin color={"white"} strokeWidth={3} width={24} height={24} />
            ),
            component: LocationSettingsPage,
        },
        {
            id: "printer",
            label: "Printers",
            icon: () => (
                <Printer color={"white"} strokeWidth={2} width={24} height={24} />
            ),
            component: PrinterSettingsPage,
        },
        /*
            {
                id: "revenue",
                label: "Daily Revenue",
                icon: () => (
                    <DollarCircle
                        color={"white"}
                        strokeWidth={2}
                        width={24}
                        height={24}
                    />
                ),
                component: RevenueReportPage,
            },*/
    ];

export default function Settings() {
    const router = useRouter();
    const { page } = useLocalSearchParams<{ page?: string }>();

    const status = SessionStore((state) => state.status);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

    // Validate page param
    const initialPage = SETTINGS_PAGES.some((p) => p.id === page)
        ? (page as SettingsPageId)
        : hasSelectedLocation
            ? "status"
            : "preferences";

    const [selectedId, setSelectedId] = useState<SettingsPageId>(initialPage);

    useEffect(() => {
        if (page && SETTINGS_PAGES.some((p) => p.id === page)) {
            setSelectedId(page as SettingsPageId);
        }
    }, [page]);

    const ActivePage =
        SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
        PreferencesSettingsPage;

    return (
        <View className="flex flex-row h-full bg-primaryBg">
            <View className="w-1/4 flex flex-col gap-4 bg-darkerBg border border-b-0 border-faintWhite p-3">
                {SETTINGS_PAGES.map((page) => {
                    if (
                        ["status", "preferences", "location", "printer"].includes(page.id) &&
                        status !== "ready"
                    ) {
                        return null;
                    }
                    if (["status", "printer"].includes(page.id) && !hasSelectedLocation) {
                        return null;
                    }
                    return (
                        <Pressable
                            key={page.id}
                            className="w-full p-3 rounded-xl flex-row items-center gap-2"
                            style={
                                selectedId === page.id && {
                                    backgroundColor: "#373740",
                                }
                            }
                            onPress={() => {
                                setSelectedId(page.id);
                            }}
                        >
                            {page.icon()}
                            <Text className="text-xl font-semibold text-white">
                                {page.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <ScrollView className="flex-1 h-full p-7">
                <ActivePage />
            </ScrollView>
        </View>
    );
}
