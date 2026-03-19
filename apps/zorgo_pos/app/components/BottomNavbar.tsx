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

} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { twMerge } from "tailwind-merge";


export default function BottomNavbar() {
    const startDate = useOrderStore((state) => state.startDate);
    const primaryColor = BrandingStore((state) => state.branding?.primary_color);
    const user = LocationStore((state) => state.user);
    const device = LocationStore((state) => state.device);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const locationId = selectedLocation?.location_id ?? null;
    const [calendarOpen, setCalendarOpen] = useState(false);
    const [viewActive, setViewActive] = useState(true);
    const [loadingOrders, setLoadingOrders] = useState(false);

    const activePage = usePathname();

    const switchToActive = useCallback(() => {
        if (viewActive) return;
        setCalendarOpen(false);
        setViewActive(true);
    }, [viewActive]);

    const switchToCompleted = useCallback(() => {
        if (!viewActive) return;
        setCalendarOpen(false);
        setViewActive(false);
    }, [viewActive]);

    const handlePageChange = (page: string) => {
        router.navigate(page as any);
    }

    return (
        <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
            {/* Navbar */}
            <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t-2 border-faintWhite">
                {/* page links */}
                <View className="flex-row items-center gap-8 ml-4">

                    <Pressable className="flex-row items-center gap-2" onPress={() => handlePageChange("/settings")}>
                        <Wrench color="white" strokeWidth={2} width={24} height={24} />
                        <Text className={twMerge("text-[rgba(255,255,255,0.5)] text-2xl", activePage === "/settings" && "text-white")}>
                            Settings
                        </Text>
                    </Pressable>

                    <Pressable className="flex-row items-center gap-2" onPress={() => handlePageChange("/")}>
                        <Home color="white" strokeWidth={2} width={24} height={24} />
                        <Text className={twMerge("text-[rgba(255,255,255,0.5)] text-2xl", activePage === "/" && "text-white")}>
                            Home
                        </Text>
                    </Pressable>



                </View>
                <View className="ml-auto flex-row items-center gap-4">
                    {(activePage !== "/menu") && (activePage !== "/settings") && (
                        <Pressable
                            className="flex-row items-center gap-2 bg-primaryBg h-14 rounded-xl border-2 border-faintWhite px-4"
                            onPress={viewActive ? switchToCompleted : switchToActive}
                        >
                            <DataTransferBoth
                                width={24}
                                height={24}
                                color="white"
                                transform="rotate(90)"
                                strokeWidth={2}
                            />
                            <Text className="text-xl font-semibold text-white">
                                {viewActive ? "Active Orders" : "Completed Orders"}
                            </Text>
                        </Pressable>
                    )}

                    {(!viewActive || (activePage !== "/menu") && (activePage !== "/settings") &&
                        <View className="flex-row items-center gap-2 bg-primaryBg h-14 rounded-xl border-2 border-faintWhite px-4">
                            <TouchableOpacity
                                className="flex-row items-center h-full gap-2"
                                onPress={() => setCalendarOpen(!calendarOpen)}
                                disabled={loadingOrders}
                            >
                                <Calendar
                                    color="white"
                                    strokeWidth={2}
                                    width={24}
                                    height={24}
                                />
                                <Text className="text-xl font-semibold text-white">
                                    {startDate
                                        ? format(startDate, "MM/dd/yyyy")
                                        : format(new Date(), "MM/dd/yyyy")}
                                </Text>
                            </TouchableOpacity>
                            <CalendarModal
                                calendarOpen={calendarOpen}
                                setCalendarOpen={setCalendarOpen}
                                {...({
                                    onLoadingChange: setLoadingOrders,
                                } as any)}
                            />
                        </View>
                    )}

                    <Pressable
                        className={twMerge("w-[150px] gap-2 flex h-14 bg-primary rounded-xl items-center justify-center flex-row border-2 border-faintWhite", activePage === "/menu" && "bg-white")}
                        style={{ elevation: 10 }}
                        onPress={() => {
                            CartStore.getState().resetOrder();
                            handlePageChange("/menu");
                        }}
                    >
                        <Plus
                            color={activePage === "/menu" ? (primaryColor ?? "#000") : "white"}
                            strokeWidth={3}
                            width={24}
                            height={24}
                        />
                        <Text className={twMerge("font-bold text-center text-xl text-primaryText", activePage === "/menu" && "text-primary")}>
                            New Order
                        </Text>
                    </Pressable>
                </View>
            </View>
        </SafeAreaView >
    )
}