import { useLocationStore } from "@zorgo/universal";
import React from "react";
import { View, Text, StyleSheet, FlatList, Pressable } from "react-native";

import { twMerge } from "tailwind-merge";

const LocationSettingsPage = () => {
	const locations = useLocationStore((state) => state.locations);
	const selectedLocation = useLocationStore((state) => state.selectedLocation);
	const setSelectedLocation = useLocationStore((state) => state.setSelectedLocation);

	return (
		<View className="flex flex-col gap-8">
			<Text className="text-5xl font-bold text-fontColor">Locations</Text>

			<View className="flex flex-col gap-2">
				{locations.map((location) => (
					<Pressable
						key={location.location_id}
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
