import { LocationStore } from "@zorgo/universal";
import React from "react";
import { View, Text, Pressable } from "react-native";

const LocationSettingsPage = () => {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const setSelectedLocation = LocationStore((state) => state.setSelectedLocation);

	return (
		<View className="flex flex-col gap-8">
			<Text className="text-4xl font-bold text-fontColor">Locations</Text>

			<View className="flex flex-col gap-2">
				{locations.map((location) => (
					<Pressable
						key={location.location_id}
						className={`flex flex-row items-center justify-between p-4 rounded-2xl ${
							selectedLocation?.location_id === location.location_id
								? "bg-primary"
								: "bg-secondaryBg"
						}`}
						onPress={() => setSelectedLocation(location)}
					>
						<Text className={"text-xl font-bold " + (selectedLocation?.location_id === location.location_id ? "text-primaryText" : "text-fontColor")}>
							{location.name}
						</Text>
					</Pressable>
				))}
			</View>
		</View>
	);
};

export default LocationSettingsPage;
