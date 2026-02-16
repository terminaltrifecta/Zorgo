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
import { Plus } from "iconoir-react-native";
import Color from "color";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
	const orders = useOrderStore((state) => state.orders);
	const selectedDate = useOrderStore((state) => state.selectedDate);
	const user = LocationStore((state) => state.user);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

	const [calendarOpen, setCalendarOpen] = useState(false);

	const branding = BrandingStore((state) => state.branding);

	// If user is logged out OR no location is selected, show an explicit empty state on the Orders screen.
	if (!user || !hasSelectedLocation) {
		return (
			<View className="flex-1 justify-center items-center bg-white" style={{backgroundColor:"white"}}>
				<Text className="text-[60px] font-extrabold text-[rgb(75,75,100)]">
					Let's begin!
				</Text>

				<View className="w-1/4">
					<Text className="mt-2.5 text-xl text-center mb-5 text-[rgba(75,75,100,0.75)]">
						{!user
							? "Sign in to load your locations and begin viewing orders."
							: "Select a location to start receiving orders."}
					</Text>

					<Link
						href={{
							pathname: "/settings",
							params: { page: !user ? "account" : "location" },
						}}
						asChild>
						<TouchableOpacity className="bg-primary px-4 py-4 rounded-2xl shadow-md">
							<Text className="text-primaryText font-bold text-center text-xl">
								{!user ? "Go to Sign In" : "Select Location"}
							</Text>
						</TouchableOpacity>
					</Link>
				</View>
			</View>
		);
	}

	return (
		<SafeAreaProvider className="flex-1 bg-white" style={{backgroundColor:"white"}}>
			{/* Navbar */}
			<View className="p-5 pt-10 px-[50px] flex-row items-center border-b-2 border-[rgba(75,75,100,0.15)]">
				<Link href={"/settings"}>
					<View className="p-[5px] px-5 bg-[#EBEBEB] rounded-2xl h-12 justify-center">
						<Image
							style={{ width: 30, height: 30 }}
							source={require("../assets/images/settings-cog-icon.png")}
						/>
					</View>
				</Link>

				<View className="flex-row items-center justify-around flex-1 mx-2.5 bg-secondaryBg h-12 rounded-2xl">
					<TouchableOpacity
						className="flex-row items-center h-full"
						onPress={() => setCalendarOpen(!calendarOpen)}>
						<Image
							style={{ width: 30, height: 30, marginRight: 10 }}
							source={require("../assets/images/calendar-icon.png")}
						/>

						<Text
							className={twMerge(
								"text-lg mr-2.5 font-semibold",
								selectedDate && !isToday(selectedDate)
									? "text-primary"
									: "text-black"
							)}>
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
					<View className="w-48 gap-4 flex h-12 bg-primary rounded-2xl items-center justify-center flex-row">
						<Plus color={branding.primary_text} strokeWidth={2.5} width={20} height={20}/>
						<Text className="text-primaryText font-bold text-center text-lg">New Order</Text>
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
