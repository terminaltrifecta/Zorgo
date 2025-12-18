import React from "react";
import { View, Text, StyleSheet, FlatList, Pressable } from "react-native";
import {
	useGetLocations,
	useSelectedLocation,
	useSetSelectedLocation,
} from "@zorgo/native/store/SessionStore";
import { twMerge } from "tailwind-merge";

const LocationSettingsPage = () => {
	const locations = useGetLocations();
	const selectedLocation = useSelectedLocation();
	const setSelectedLocation = useSetSelectedLocation();

	return (
		<View className="flex flex-col gap-8">
			<Text className="text-5xl font-bold text-fontColor">Locations</Text>

			<View className="flex flex-col gap-2">
				{locations.map((location) => (
					<Pressable
						className={twMerge(
							selectedLocation?.location_id === location.location_id
								? "bg-zirple-200"
								: "bg-gray-400",
							"flex flex-row items-center justify-between p-4 rounded-lg text-white"
						)}
						onPress={() => setSelectedLocation(location)}
					>
						<Text className="text-white text-2xl font-bold">
							{location.name}
						</Text>
					</Pressable>
				))}
			</View>
		</View>
	);
};

export default LocationSettingsPage;
