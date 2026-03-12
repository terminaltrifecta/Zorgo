import "../global.css";
import { Text, TouchableOpacity, FlatList, View } from "react-native";
import { useState } from "react";
import OrderSummary from "./components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "./components/CalendarModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { LocationStore } from "@zorgo/universal";
import {
    Plus,
    GoogleCircleSolid,
    MapPin,
    Filter,
    Menu,
    Calendar,
    NavArrowDownSolid,
    NavArrowLeftSolid,
    NavArrowRightSolid,
} from "iconoir-react-native";

import { useGetOrders } from "@zorgo/universal/store/OrderStore";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
    const orders = useGetOrders();
    const selectedDate = useOrderStore((state) => state.startDate);
    const user = LocationStore((state) => state.user);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

    const [calendarOpen, setCalendarOpen] = useState(false);
    const [ordersListWidth, setOrdersListWidth] = useState(0);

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

    const orderColumns = [];
    for (let i = 0; i < orders.length; i+=2) {
        if(i == orders.length - 1) {
            orderColumns.push([orders[i]]);
        } else {
            orderColumns.push([orders[i], orders[i+1]]);
        }
    }

    const columnWidth = ordersListWidth > 0 ? ordersListWidth / 3 : undefined;

    return (
        <View className="flex-1 bg-primaryBg">
            {/* Top safe area: match the main content background */}
            <SafeAreaView edges={["top"]} className="bg-primaryBg" />
                    <View className="flex-row items-center justify-between px-5 pt-10 opacity-25">
                        
                        <View className="flex-row items-center gap-2">
                            <NavArrowLeftSolid
                                color={"white"}
                                width={24}
                                height={24}
                            />
                            <Text className="text-white text-xl font-semibold">Newer Orders</Text>
                        </View>

                        <Text className="text-white text-2xl font-semibold">{orders.length} Order{orders.length === 1 ? "" : "s"}</Text>

                        <View className="flex-row items-center gap-2">
                            <Text className="text-white text-xl font-semibold">Older Orders</Text>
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
                        data={orderColumns}
                        onLayout={(e) =>
                            setOrdersListWidth(e.nativeEvent.layout.width)
                        }
                        keyExtractor={(_, index) => String(index)}
                        renderItem={({ item }) => (
                            <View style={{ width: columnWidth }}>
                                <View className="flex-1">
                                
                                    <OrderSummary
                                        key={item[0].order_id}
                                        order={item[0]}
                                    />
                                
                                </View>

                                <View className="flex-1">
                                
                                    {item[1] && <OrderSummary
                                        key={item[1].order_id}
                                        order={item[1]}
                                    />}
                                
                                </View>
                                
                            </View>
                        )}
                    />
 

            {/* Bottom safe area: match the navbar background */}
            <SafeAreaView edges={["bottom"]} className="bg-darkerBg">
                {/* Navbar */}
                <View className="p-4 flex-row items-center gap-4 bg-darkerBg border-t-2 border-faintWhite">
                    {/* page links */}
                    <View className="flex-row items-center gap-8 ml-4">
                        <Link href={"/"} disabled>
                            <Text className="text-white text-2xl font-semibold">Orders</Text>
                        </Link>
                        <Link href={"/settings"}>
                            <Text className="text-[rgba(255,255,255,0.5)] text-2xl">Settings</Text>
                        </Link>
                    </View>


                    <View className="flex-row items-center gap-2 bg-primaryBg h-14 rounded-xl border-2 border-faintWhite px-4 ml-auto">
                        <TouchableOpacity
                            className="flex-row items-center h-full gap-2"
                            onPress={() => setCalendarOpen(!calendarOpen)}
                        >
                            <Calendar
                                color="white"
                                strokeWidth={2}
                                width={24}
                                height={24}
                            />

                            <Text className="text-xl font-semibold text-white">
                                {selectedDate
                                    ? format(selectedDate, "MM/dd/yyyy")
                                    : format(new Date(), "MM/dd/yyyy")}
                            </Text>
                        </TouchableOpacity>

                        <CalendarModal
                            calendarOpen={calendarOpen}
                            setCalendarOpen={setCalendarOpen}
                        />
                    </View>

                    <Link href={"/menu"}>
                        <View
                            className="w-[150px] gap-2 flex h-14 bg-primary rounded-xl items-center justify-center flex-row border-2 border-faintWhite"
                            style={{ elevation: 10 }}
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
                        </View>
                    </Link>
                </View>
            </SafeAreaView>
        </View>
    );
}
