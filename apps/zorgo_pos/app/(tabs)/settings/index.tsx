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
import PrinterSettingsPage from "./_components/PrinterSettingsPage";
import ReaderSettingsPage from "./_components/ReaderSettingsPage";
import CashManagementPage from "./_components/CashManagementPage";
import { twMerge } from "tailwind-merge";
import RevenueReportPage from "./_components/RevenueReportPage";
import DebugPage from "./_components/DebugPage";
import {
    User,
    MapPin,
    Printer,
    CreditCard,
    DollarCircle,
    Bug,
} from "iconoir-react-native";
import { LocationStore } from "@zorgo/universal/store";
import { useGetUser } from "@zorgo/native/store";

type SettingsPageId = string;

const SETTINGS_PAGES: Array<{
    id: SettingsPageId;
    label: string;
    icon: () => React.ReactElement;
    component: React.FC;
}> = [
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
        {
            id: "reader",
            label: "Card Reader",
            icon: () => (
                <CreditCard
                    color={"white"}
                    strokeWidth={2}
                    width={24}
                    height={24}
                />
            ),
            component: ReaderSettingsPage,
        },
        {
            id: "cash",
            label: "Cash Management",
            icon: () => (
                <DollarCircle
                    color={"white"}
                    strokeWidth={2}
                    width={24}
                    height={24}
                />
            ),
            component: CashManagementPage,
        },
        {
            id: "debug",
            label: "Debug",
            icon: () => (
                <Bug
                    color={"white"}
                    strokeWidth={2}
                    width={24}
                    height={24}
                />
            ),
            component: DebugPage,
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

    // hide certain pages if the user isn't logged in or hasn't selected a location
    const sessionUser = useGetUser();
    const device = LocationStore((state) => state.device);
    const supabaseClient = LocationStore((state) => state.supabaseClient);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

    // Validate page param
    const initialPage = SETTINGS_PAGES.some((p) => p.id === page)
        ? (page as SettingsPageId)
        : "account";

    const [selectedId, setSelectedId] = useState<SettingsPageId>(initialPage);

    useEffect(() => {
        if (page && SETTINGS_PAGES.some((p) => p.id === page)) {
            setSelectedId(page as SettingsPageId);
        }
    }, [page]);

    const ActivePage =
        SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
        AccountSettingsPage;

    return (
        <View className="flex flex-row h-full bg-primaryBg">
            <View className="w-1/4 flex flex-col gap-4 bg-darkerBg border border-b-0 border-faintWhite p-3">
                {SETTINGS_PAGES.map((page) => {
                    // hide certain pages if the user isn't logged in or hasn't selected a location
                    if (
                        ["location", "printer", "reader", "cash"].includes(
                            page.id,
                        ) &&
                        sessionUser == null
                    ) {
                        return <></>;
                    }
                    if (
                        ["printer", "reader", "cash"].includes(page.id) &&
                        !hasSelectedLocation
                    ) {
                        return <></>;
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
