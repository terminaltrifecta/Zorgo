import "../global.css";
import {
    Text,
    TouchableOpacity,
    FlatList,
    View,
    Pressable,
    ActivityIndicator,
} from "react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import OrderSummary from "./components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link, router } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "./components/CalendarModal";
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
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { twMerge } from "tailwind-merge";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
    const orders = useGetOrders();
    const startDate = useOrderStore((state) => state.startDate);
    const fetchOrders = useOrderStore((state) => state.fetchOrders);
    const user = LocationStore((state) => state.user);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;
    const locationId = selectedLocation?.location_id ?? null;

    const [calendarOpen, setCalendarOpen] = useState(false);
    const [ordersListWidth, setOrdersListWidth] = useState(0);
    const [orderCardMaxHeight, setOrderCardMaxHeight] = useState(0);
    const [viewActive, setViewActive] = useState(true);

    const [loadingOrders, setLoadingOrders] = useState(false);
    const [orderStoreHydrated, setOrderStoreHydrated] = useState(() => {
        const storeApi = useOrderStore as any;
        return storeApi?.persist?.hasHydrated?.() ?? true;
    });

    // On app start, OrderStore rehydration can overwrite freshly-fetched orders.
    // Track hydration so we (re)fetch once hydration is complete.
    useEffect(() => {
        const storeApi = useOrderStore as any;
        const persistApi = storeApi?.persist;
        if (!persistApi?.onFinishHydration || !persistApi?.hasHydrated) {
            setOrderStoreHydrated(true);
            return;
        }

        setOrderStoreHydrated(persistApi.hasHydrated());
        const unsubFinish = persistApi.onFinishHydration(() =>
            setOrderStoreHydrated(true),
        );
        const unsubHydrate = persistApi.onHydrate
            ? persistApi.onHydrate(() => setOrderStoreHydrated(false))
            : undefined;

        return () => {
            unsubFinish?.();
            unsubHydrate?.();
        };
    }, []);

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

    // Fetch orders for the current view/date-range once:
    // - a location is selected
    // - OrderStore hydration is complete (so it won't clobber fresh results)
    // - Active/Completed view changes
    useEffect(() => {
        if (!orderStoreHydrated) return;
        if (!locationId) return;
        const now = new Date();
        if (viewActive) {
            void refreshOrdersForRange(
                startOfDay(subDays(now, 7)),
                addHours(now, 72),
            );
        } else {
            void refreshOrdersForRange(null, null);
        }
    }, [locationId, orderStoreHydrated, refreshOrdersForRange, viewActive]);

    // If user is logged out OR no location is selected, show an explicit empty state on the Orders screen.
    if (!hasSelectedLocation) {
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

    const filteredOrders = useMemo(
        () =>
            viewActive
                ? orders.filter((order) => order.order_status !== 2)
                : orders.filter((order) => order.order_status === 2),
        [orders, viewActive],
    );

    const columnWidth = ordersListWidth > 0 ? ordersListWidth / 3.5 : undefined;
    const isOrdersBusy = loadingOrders || !orderStoreHydrated;

    return (
        <View className="flex-1 bg-primaryBg">
            {/* Top safe area: match the main content background */}
            <SafeAreaView edges={["top"]} className="bg-primaryBg" />
            {isOrdersBusy ? (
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

                        <Text className="text-white text-2xl font-semibold">
                            {filteredOrders.length} Order
                            {filteredOrders.length === 1 ? "" : "s"}
                        </Text>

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
            <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
                {/* Navbar */}
                <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t-2 border-faintWhite">
                    {/* page links */}
                    <View className="flex-row items-center gap-8 ml-4">
                        <Pressable
                            onPress={switchToActive}
                            disabled={loadingOrders}
                        >
                            <Text
                                className={twMerge(
                                    "text-white text-2xl",
                                    !viewActive && "opacity-50",
                                )}
                            >
                                Active
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={switchToCompleted}
                            disabled={loadingOrders}
                        >
                            <Text
                                className={twMerge(
                                    "text-white text-2xl",
                                    viewActive && "opacity-50",
                                )}
                            >
                                Completed
                            </Text>
                        </Pressable>
                        <Link href={"/settings"}>
                            <Text className="text-[rgba(255,255,255,0.5)] text-2xl">
                                Settings
                            </Text>
                        </Link>
                    </View>

                    {!viewActive ? (
                        <View className="flex-row items-center gap-2 bg-primaryBg h-14 rounded-xl border-2 border-faintWhite px-4 ml-auto">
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
                    ) : (
                        <View className="ml-auto"></View>
                    )}

                    <Pressable
                        className="w-[150px] gap-2 flex h-14 bg-primary rounded-xl items-center justify-center flex-row border-2 border-faintWhite"
                        style={{ elevation: 10 }}
                        onPress={() => {
                            CartStore.getState().resetOrder();
                            router.push("/menu");
                        }}
                    >
                        <Plus
                            color={"white"}
                            strokeWidth={3}
                            width={24}
                            height={24}
                        />
                        <Text className="text-primaryText font-bold text-center text-xl">
                            New Order
                        </Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        </View>
    );
}
