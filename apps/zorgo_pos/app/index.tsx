import "../global.css";
import { Text, TouchableOpacity, FlatList, View, Image } from "react-native";
import { useState } from "react";
import OrderSummary from "./components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link } from "expo-router";
import { Platform } from "react-native";

import CalendarModal from "./components/CalendarModal";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { format, isToday } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { BrandingStore, LocationStore } from "@zorgo/universal";
import { twMerge } from "tailwind-merge";
import { Plus, GoogleCircleSolid, MapPin } from "iconoir-react-native";
import Color from "color";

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

    const branding = BrandingStore((state) => state.branding);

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

    return (
        <SafeAreaProvider className="flex-1 bg-white">
            {/* Navbar */}
            <View className="p-5 pt-10 px-[50px] flex-row items-center border-b-2 border-[rgba(75,75,100,0.15)]">
                <Link href={"/settings"}>
                    <View className="p-[5px] px-5 bg-[#EBEBEB] rounded-xl h-12 justify-center">
                        <Image
                            style={{ width: 30, height: 30 }}
                            source={require("../assets/images/settings-cog-icon.png")}
                        />
                    </View>
                </Link>

                <View className="flex-row items-center justify-around flex-1 mx-2.5 bg-gray-200 h-12 rounded-xl">
                    <TouchableOpacity
                        className="flex-row items-center h-full"
                        onPress={() => setCalendarOpen(!calendarOpen)}
                    >
                        <Image
                            style={{ width: 30, height: 30, marginRight: 10 }}
                            source={require("../assets/images/calendar-icon.png")}
                        />

                        <Text
                            className={twMerge(
                                "text-lg mr-2.5 font-semibold",
                                selectedDate && !isToday(selectedDate)
                                    ? "text-primary"
                                    : "text-black",
                            )}
                        >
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
                    <View className="w-48 gap-4 flex h-12 bg-primary rounded-xl items-center justify-center flex-row">
                        <Plus
                            color={branding.primary_text}
                            strokeWidth={2.5}
                            width={20}
                            height={20}
                        />
                        <Text className="text-primaryText font-bold text-center text-lg">
                            New Order
                        </Text>
                    </View>
                </Link>
            </View>

            <View className="flex-1">
                <View className="p-[30px] pt-0 pb-0 flex-1 rounded-[50px]">
                    <FlatList
                        style={{ flex: 1 }}
                        numColumns={2}
                        data={orders}
                        keyExtractor={(item) => item.order_id.toString()}
                        renderItem={({ item }) => {
                            return <OrderSummary order={item} />;
                        }}
                    />
                </View>
            </View>
        </SafeAreaProvider>
    );
}
