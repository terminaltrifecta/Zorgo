import "../../global.css";
import {
    Text,
    TouchableOpacity,
    FlatList,
    View,
    Pressable,
    ActivityIndicator,
} from "react-native";
import { useCallback, useEffect, useState } from "react";
import OrderSummary from "../components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link, router } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "../components/CalendarModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { addHours, format, startOfDay, subDays } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { CartStore, LocationStore } from "@zorgo/universal";
import {
    Plus,
    GoogleCircleSolid,
    MapPin,
    Calendar,
    NavArrowLeftSolid,
    NavArrowRightSolid,
    DataTransferBoth,
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { twMerge } from "tailwind-merge";
import { SessionStore } from "@zorgo/native/store";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
    const orders = useGetOrders();
    const startDate = useOrderStore((state) => state.startDate);
    const fetchOrders = useOrderStore((state) => state.fetchOrders);
    const user = SessionStore((state) => state.user);
    const device = LocationStore((state) => state.device);
    const supabaseClient = LocationStore((state) => state.supabaseClient);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;
    const locationId = selectedLocation?.location_id ?? null;
    const canFetchOrders =
        locationId != null && (user != null || device != null);

    const [calendarOpen, setCalendarOpen] = useState(false);
    const [ordersListWidth, setOrdersListWidth] = useState(0);
    const [orderCardMaxHeight, setOrderCardMaxHeight] = useState(0);
    const [viewActive, setViewActive] = useState(true);

    const [loadingOrders, setLoadingOrders] = useState(false);

    const refreshOrdersForRange = useCallback(
        async (start: Date | null, end: Date | null) => {
            if (locationId == null) return;
            setLoadingOrders(true);
            const storeApi = useOrderStore as any;
            storeApi.setState({ startDate: start, endDate: end });
            try {
                await fetchOrders(locationId);
            } finally {
                setLoadingOrders(false);
            }
        },
        [fetchOrders, locationId],
    );



    // Fetch whenever:
    // - selected location changes
    // - Active/Completed view changes
    // - auth context becomes available (user/device), e.g. after recovering from an expired JWT
    useEffect(() => {
        if (!canFetchOrders) return;
        const now = new Date();
        if (viewActive) {
            void refreshOrdersForRange(
                startOfDay(subDays(now, 7)),
                addHours(now, 72),
            );
        } else {
            void refreshOrdersForRange(null, null);
        }
    }, [canFetchOrders, refreshOrdersForRange, viewActive]);

    // If auth recovers (e.g. after an expired JWT) but location/view didn't change,
    // make sure we still refresh orders at least once.
    useEffect(() => {
        if (!locationId) return;
        const { data } = supabaseClient.auth.onAuthStateChange((event) => {
            if (
                event !== "SIGNED_IN" &&
                event !== "TOKEN_REFRESHED" &&
                event !== "USER_UPDATED"
            ) {
                return;
            }

            // Only auto-refresh if we currently have nothing shown.
            if (orders.length > 0) return;

            const now = new Date();
            if (viewActive) {
                void refreshOrdersForRange(
                    startOfDay(subDays(now, 7)),
                    addHours(now, 72),
                );
            } else {
                void refreshOrdersForRange(null, null);
            }
        });

        return () => {
            data.subscription.unsubscribe();
        };
    }, [
        locationId,
        orders.length,
        refreshOrdersForRange,
        supabaseClient,
        viewActive,
    ]);

    const filteredOrders = viewActive
        ? orders.filter((order) => order.order_status !== 2)
        : orders.filter((order) => order.order_status === 2);

    // If user is logged out OR no location is selected, show an explicit empty state on the Orders screen.
    if (!hasSelectedLocation || (user == null && device == null)) {
        return (
            <View className="flex-1 justify-center items-center bg-primaryBg">
                <View>
                    <Text className="text-white text-5xl font-bold mb-4">
                        Let's get you started.
                    </Text>
                    {!user ? (
                        <Text className="text-white text-2xl mb-8 opacity-75">
                            Sign in to load your locations and {"\n"}begin
                            viewing orders.
                        </Text>
                    ) : (
                        <Text className="text-white text-2xl mb-8 opacity-75">
                            Select a location to start receiving orders.
                        </Text>
                    )}

                    <Link
                        href={{
                            pathname: "/settings",
                            params: { page: !user ? "account" : "location" },
                        }}
                        asChild
                    >
                        <TouchableOpacity
                            className="bg-primary rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[200px] p-3 mt-8"
                            style={{ elevation: 10 }}
                        >
                            {!user ? (
                                <GoogleCircleSolid
                                    color={"white"}
                                    strokeWidth={2}
                                    width={24}
                                    height={24}
                                />
                            ) : (
                                <MapPin
                                    color={"white"}
                                    strokeWidth={2}
                                    width={24}
                                    height={24}
                                />
                            )}
                            <Text className="text-white font-semibold text-xl">
                                {!user ? "Go to Sign In" : "Select Location"}
                            </Text>
                        </TouchableOpacity>
                    </Link>
                </View>
            </View>
        );
    }

    const columnWidth = ordersListWidth > 0 ? ordersListWidth / 3.5 : undefined;

    return (
        <View className="flex-1 bg-primaryBg">
            {/* Top safe area: match the main content background */}
            <SafeAreaView edges={["top"]} className="bg-primaryBg" />
            {loadingOrders && filteredOrders.length === 0 ? (
                <View className="flex-1 flex-row items-center justify-center gap-4">
                    <ActivityIndicator color="white" />
                    <Text className="text-white text-2xl">Loading orders</Text>
                </View>
            ) : (
                <>
                    <View className="flex-row items-center justify-between px-5 pt-10 opacity-25">
                        <View className="flex-row items-center gap-2">
                            <NavArrowLeftSolid
                                color={"white"}
                                width={24}
                                height={24}
                            />
                            <Text className="text-white text-xl font-semibold">
                                Newer Orders
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                            {loadingOrders && (
                                <ActivityIndicator color="white" size="small" />
                            )}
                            <Text className="text-white text-2xl font-semibold">
                                {filteredOrders.length} Order
                                {filteredOrders.length === 1 ? "" : "s"}
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                            <Text className="text-white text-xl font-semibold">
                                Older Orders
                            </Text>
                            <NavArrowRightSolid
                                color={"white"}
                                width={24}
                                height={24}
                            />
                        </View>
                    </View>
                    <FlatList
                        className="flex-1 m-5 mt-0"
                        horizontal={true}
                        data={filteredOrders}
                        onLayout={(e) =>
                            setOrdersListWidth(e.nativeEvent.layout.width)
                        }
                        keyExtractor={(item) => String(item.order_id)}
                        renderItem={({ item }) => (
                            <View style={{ width: columnWidth }}>
                                <View
                                    className="flex-1"
                                    onLayout={(e) => {
                                        const h = e.nativeEvent.layout.height;
                                        setOrderCardMaxHeight((prev) =>
                                            prev === h ? prev : h,
                                        );
                                    }}
                                >
                                    <OrderSummary
                                        order={item}
                                        containerMaxHeight={
                                            orderCardMaxHeight > 0
                                                ? orderCardMaxHeight
                                                : undefined
                                        }
                                    />
                                </View>
                            </View>
                        )}
                    />
                </>
            )}

            {/* Bottom safe area: match the navbar background */}

        </View>
    );
}
