import "../../global.css";
import {
    Text,
    TouchableOpacity,
    FlatList,
    View,
    Pressable,
    ActivityIndicator,
    Settings,
} from "react-native";
import { useCallback, useEffect, useState } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { router, usePathname } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "../components/CalendarModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { addHours, format, startOfDay, subDays } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { BrandingStore, CartStore, LocationStore } from "@zorgo/universal";
import {
    Plus,
    GoogleCircleSolid,
    MapPin,
    Calendar,
    NavArrowLeftSolid,
    NavArrowRightSolid,
    DataTransferBoth,
    Home,
    Wrench,
    PageFlip,
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { twMerge } from "tailwind-merge";

const SettingsPageButtons = () => {
    return <View className="ml-auto flex-row items-center gap-4"></View>;
};

const MenuPageButtons = () => {
    return <View className="ml-auto flex-row items-center gap-4"></View>;
};
const OrderPageButtons = ({
    primaryColor,
    primaryText,
}: {
    primaryColor: string;
    primaryText: string;
}) => {
    /*
    const [viewPreparing, setPreparingActive] = useState(true);

    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);

    const switchToPreparing = useCallback(() => {
        if (viewPreparing) return;
        setPreparingActive(true);
    }, [viewPreparing]);

    const switchToReady = useCallback(() => {
        if (!viewPreparing) return;
        setPreparingActive(false);
    }, [viewPreparing]);*/

    const handlePageChange = (page: string) => {
        router.navigate(page as any);
    };

    return (
        <View className="ml-auto flex-row items-center gap-4">
            <Pressable
                className="w-[150px] gap-2 flex h-14 rounded-xl items-center justify-center flex-row border-2 border-faintWhite"
                style={{ backgroundColor: primaryColor, elevation: 10 }}
                onPress={() => {
                    CartStore.getState().resetOrder();
                    handlePageChange("/menu");
                }}
            >
                <Plus
                    color={primaryText}
                    strokeWidth={3}
                    width={24}
                    height={24}
                />
                <Text
                    className="font-bold text-center text-xl"
                    style={{ color: primaryText }}
                >
                    New Order
                </Text>
            </Pressable>
        </View>
    );
};

export default function BottomNavbar() {
    const startDate = useOrderStore((state) => state.startDate);
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const user = LocationStore((state) => state.user);
    const device = LocationStore((state) => state.device);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const locationId = selectedLocation?.location_id ?? null;
    const [calendarOpen, setCalendarOpen] = useState(false);

    const [loadingOrders, setLoadingOrders] = useState(false);

    const activePage = usePathname();

    const handlePageChange = (page: string) => {
        router.navigate(page as any);
    };

    const buttons = {
        "/": (
            <OrderPageButtons
                primaryColor={primaryColor}
                primaryText={primaryText}
            />
        ),
        "/settings": <SettingsPageButtons />,
        "/menu": <MenuPageButtons />,
    };

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            {/* Navbar */}
            <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t border-faintBlack">
                {/* page links */}
                <View className="flex-row items-center gap-8 ml-4 py-4">
                    <Pressable
                        className={twMerge(
                            "flex-row items-center gap-2",
                            activePage !== "/" && "opacity-50",
                        )}
                        onPress={() => handlePageChange("/")}
                    >
                        <PageFlip
                            color="white"
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-2xl">Orders</Text>
                    </Pressable>

                    <Pressable
                        className={twMerge(
                            "flex-row items-center gap-2",
                            activePage !== "/settings" && "opacity-50",
                        )}
                        onPress={() => handlePageChange("/settings")}
                    >
                        <Wrench
                            color="white"
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-2xl">Settings</Text>
                    </Pressable>
                </View>
                {buttons[activePage as keyof typeof buttons]}
            </View>
        </SafeAreaView>
    );
}
