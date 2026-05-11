import "../../global.css";
import {
    Text,
    Pressable,
    FlatList,
    View,
    ActivityIndicator,
} from "react-native";
import { useCallback, useEffect, useState } from "react";
import OrderSummary, {
    ORDER_SUMMARY_LIST_CELL_WIDTH_PX,
} from "../components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link } from "expo-router";
import { Platform } from "react-native";

import { format, isSameDay, isToday } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    localDayOrderBounds,
    LocationStore,
} from "@zorgo/universal";
import { SessionStore } from "@zorgo/native/store";
import { GoogleCircleSolid, MapPin } from "iconoir-react-native";
import { useOrderSections } from "../hooks/useOrderSections";
import { useOrdersView } from "../hooks/useOrdersView";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
    const { activeOrders, pastOrders } = useOrderSections();
    const { view } = useOrdersView();
    const fetchOrders = useOrderStore((state) => state.fetchOrders);
    const startDate = useOrderStore((state) => state.startDate);
    const endDate = useOrderStore((state) => state.endDate);
    const sessionUser = SessionStore((state) => state.user);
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
    const [loadingOrders, setLoadingOrders] = useState(false);
    const [listHeight, setListHeight] = useState<number | undefined>();

    // Single local day from the calendar; "today" uses the same bounds as any other day.
    // When the store range is not exactly today (e.g. another calendar day), show all orders.
    const isViewingToday =
        startDate == null ||
        (startDate != null &&
            endDate != null &&
            isSameDay(startDate, endDate) &&
            isToday(startDate));
    const displayOrders = isViewingToday
        ? (view === "active" ? activeOrders : pastOrders)
        : [...activeOrders, ...pastOrders];

    const renderOrder = useCallback(
        ({ item }: { item: (typeof displayOrders)[number] }) => (
            <View
                className="mx-2"
                style={{ width: ORDER_SUMMARY_LIST_CELL_WIDTH_PX }}>
                <OrderSummary
                    order={item}
                    containerMaxHeight={listHeight}
                />
            </View>
        ),
        [listHeight],
    );

    const getOrderLayout = useCallback(
        (_: ArrayLike<(typeof displayOrders)[number]> | null | undefined, index: number) => ({
            length: ORDER_SUMMARY_LIST_CELL_WIDTH_PX,
            offset: ORDER_SUMMARY_LIST_CELL_WIDTH_PX * index,
            index,
        }),
        [],
    );

    const refreshOrdersForRange = useCallback(async () => {
        if (locationId == null) return;
        setLoadingOrders(true);
        const { start, end } = localDayOrderBounds(new Date());
        useOrderStore.setState({ startDate: start, endDate: end });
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
            if (activeOrders.length > 0 || pastOrders.length > 0) return;

            void refreshOrdersForRange();
        });

        return () => {
            data.subscription.unsubscribe();
        };
    }, [locationId, activeOrders.length, pastOrders.length, refreshOrdersForRange, supabaseClient]);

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
                        <Pressable
                            className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[200px] p-3 mt-8"
                            style={({ pressed }) => ({
                                backgroundColor: primaryColor,
                                elevation: 10,
                                opacity: pressed ? 0.8 : 1,
                            })}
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
                        </Pressable>
                    </Link>
                </View>
            </View>
        );
    }

    // Calendar picks one local day (startOfDay..endOfDay). Default list window spans many days — no banner.
    const viewingOtherCalendarDay =
        startDate != null &&
        endDate != null &&
        isSameDay(startDate, endDate) &&
        !isToday(startDate);

    return (
        <View className="flex-1 bg-primaryBg">
            {viewingOtherCalendarDay && (
                <View className="bg-lighterBg border-b border-faintWhite px-4 py-2">
                    <Text className="text-white text-center text-lg font-medium">
                        Viewing orders from {format(startDate, "dd/MM/yyyy")}
                    </Text>
                </View>
            )}
            {/* Loading screen */}

            {loadingOrders && displayOrders.length === 0 ? (
                <View className="flex-1 flex-row items-center justify-center gap-4">
                    <ActivityIndicator color="white" />
                    <Text className="text-white text-2xl">Loading orders</Text>
                </View>
            ) : (
                displayOrders.length > 0 && (
                    <View
                        className="flex-1 m-5"
                        onLayout={(e) => setListHeight(e.nativeEvent.layout.height)}
                    >
                        <FlatList
                            className="flex-1"
                            horizontal={true}
                            data={displayOrders}
                            keyExtractor={(item) => String(item.order_id)}
                            renderItem={renderOrder}
                            getItemLayout={getOrderLayout}
                            initialNumToRender={4}
                            maxToRenderPerBatch={4}
                            windowSize={5}
                            removeClippedSubviews
                        />
                    </View>
                )
            )}
            {displayOrders.length === 0 && !loadingOrders && (
                <View className="flex-1 flex-row items-center justify-center gap-4">
                    <Text className="text-white text-2xl">
                        {isViewingToday
                            ? (view === "active" ? "No active orders." : "No completed orders.")
                            : "No orders."}
                    </Text>
                </View>
            )}

            {/* Bottom safe area: match the navbar background */}
        </View>
    );
}
