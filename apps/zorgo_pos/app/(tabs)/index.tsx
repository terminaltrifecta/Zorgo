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

import { SafeAreaView } from "react-native-safe-area-context";
import { addHours, startOfDay, subDays } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    CartStore,
    LocationStore,
} from "@zorgo/universal/store";
import { useGetUser } from "@zorgo/native/store";
import {
    Plus,
    GoogleCircleSolid,
    MapPin,
    NavArrowLeftSolid,
    NavArrowRightSolid,
    DataTransferBoth,
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { twMerge } from "tailwind-merge";
import { SessionStore } from "@zorgo/native/store";
import { isOrderFullyPaidFromCharges } from "@zorgo/universal/utils/orderPaymentUtils";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
    const orders = useGetOrders();
    const fetchOrders = useOrderStore((state) => state.fetchOrders);
    const sessionUser = useGetUser();
    const device = LocationStore((state) => state.device);
    const supabaseClient = LocationStore((state) => state.supabaseClient);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;
    const locationId = selectedLocation?.location_id ?? null;
    const canFetchOrders =
        locationId != null && (sessionUser != null || device != null);
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const [ordersListWidth, setOrdersListWidth] = useState(0);
    const [orderCardMaxHeight, setOrderCardMaxHeight] = useState(0);
    const statusFilter = useOrderStore((state) => state.statusFilter);

    const [loadingOrders, setLoadingOrders] = useState(false);

    const refreshOrdersForRange = useCallback(async () => {
        if (locationId == null) return;
        setLoadingOrders(true);
        const now = new Date();
        // abrituarily long range of 7 days in the past (start of day) through 72 hours in the future
        // to avoid wiping the UI on the start of a new day.
        const start = startOfDay(subDays(now, 3));
        const end = addHours(now, 72);
        const storeApi = useOrderStore as any;
        storeApi.setState({ startDate: start, endDate: end });
        try {
            await fetchOrders(locationId);
        } finally {
            setLoadingOrders(false);
        }
    }, [fetchOrders, locationId]);

    // Fetch whenever the auth/location context becomes available.
    useEffect(() => {
        if (!canFetchOrders) return;
        void refreshOrdersForRange();
    }, [canFetchOrders, refreshOrdersForRange]);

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

            void refreshOrdersForRange();
        });

        return () => {
            data.subscription.unsubscribe();
        };
    }, [locationId, orders.length, refreshOrdersForRange, supabaseClient]);

    // Filtered orders by status
    let filteredOrders = orders.filter(
        (order) => order.order_status === statusFilter,
    );

    // If viewing served orders, show the unpaid orders first
    if (statusFilter === 3) {
        const unpaidOrders = filteredOrders.filter(
            (order) => !isOrderFullyPaidFromCharges(order),
        );
        const paidOrders = filteredOrders.filter((order) =>
            isOrderFullyPaidFromCharges(order),
        );
        filteredOrders = [...unpaidOrders, ...paidOrders];
    }

    // If user is logged out OR no location is selected, show an explicit empty state on the Orders screen.
    if (!hasSelectedLocation || (sessionUser == null && device == null)) {
        return (
            <View className="flex-1 justify-center items-center bg-primaryBg">
                <View>
                    <Text className="text-white text-5xl font-bold mb-4">
                        Let's get you started.
                    </Text>
                    {!sessionUser ? (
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
                            params: {
                                page: !sessionUser ? "account" : "location",
                            },
                        }}
                        asChild
                    >
                        <TouchableOpacity
                            className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[200px] p-3 mt-8"
                            style={{
                                backgroundColor: primaryColor,
                                elevation: 10,
                            }}
                        >
                            {!sessionUser ? (
                                <GoogleCircleSolid
                                    color={primaryText}
                                    strokeWidth={2}
                                    width={24}
                                    height={24}
                                />
                            ) : (
                                <MapPin
                                    color={primaryText}
                                    strokeWidth={2}
                                    width={24}
                                    height={24}
                                />
                            )}
                            <Text
                                className="font-semibold text-xl"
                                style={{ color: primaryText }}
                            >
                                {!sessionUser
                                    ? "Go to Sign In"
                                    : "Select Location"}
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
            {/* Loading screen */}

            {loadingOrders && filteredOrders.length === 0 ? (
                <View className="flex-1 flex-row items-center justify-center gap-4">
                    <ActivityIndicator color="white" />
                    <Text className="text-white text-2xl">Loading orders</Text>
                </View>
            ) : (
                filteredOrders.length > 0 && (
                    <FlatList
                        className="flex-1 m-5"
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
                )
            )}
            {filteredOrders.length === 0 && !loadingOrders && (
                <View className="flex-1 flex-row items-center justify-center gap-4">
                    <Text className="text-white text-2xl">
                        No orders with status "
                        {
                            ["Preparing", "Ready", "Served", "Removed"][
                                statusFilter - 1
                            ]
                        }
                        "
                    </Text>
                </View>
            )}

            {/* Bottom safe area: match the navbar background */}
        </View>
    );
}
