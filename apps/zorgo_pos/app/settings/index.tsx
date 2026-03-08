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
import AccountSettingsPage from "./_components/AccountSettingsPage";
import LocationSettingsPage from "./_components/LocationSettingsPage";
import PrinterSettingsPage from "./_components/PrinterSettingsPage";
import ReaderSettingsPage from "./_components/ReaderSettingsPage";
import { twMerge } from "tailwind-merge";
import RevenueReportPage from "./_components/RevenueReportPage";

import {
    User,
    MapPin,
    Printer,
    CreditCard,
    DollarCircle,
} from "iconoir-react-native";

type SettingsPageId = "account" | "location" | "printer" | "reader" | "revenue";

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
            <MapPin color={"white"} strokeWidth={2} width={24} height={24} />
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
    },
];

export default function Settings() {
    const router = useRouter();
    const { page } = useLocalSearchParams<{ page?: string }>();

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
            <View className="w-1/4 h-full flex flex-col gap-4 p-4 border-r border-faintWhite bg-darkerBg">
                <Pressable
                    className="w-11 h-11 p-2 ml-[-8px]"
                    onPress={() => {
                        router.dismissTo("/");
                    }}
                >
                    {/* Using standard Image with require for local asset */}
                    <Image
                        className="w-full h-full"
                        source={require("../../assets/images/back-icon.png")}
                    />
                </Pressable>

                {SETTINGS_PAGES.map((page) => {
                    return (
                        <Pressable
                            key={page.id}
                            className={twMerge(
                                `w-full p-3 rounded-xl flex-row items-center gap-2`,
                                selectedId === page.id
                                    ? "bg-primaryBg"
                                    : "bg-darkerBg",
                            )}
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
