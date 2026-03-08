import { LocationStore } from "@zorgo/universal";
import React from "react";
import { View, Text, Pressable } from "react-native";
import ListSelect from "./ListSelect";

const LocationSettingsPage = () => {
    const locations = LocationStore((state) => state.locations);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const setSelectedLocation = LocationStore(
        (state) => state.setSelectedLocation,
    );

    // format data for ListSelect
    const itemNames = locations.map((location) => location.name);
    const itemFunctions = locations.map(
        (location) => () => setSelectedLocation(location),
    );
    const selectedIndex = locations.findIndex(
        (location) => location.location_id === selectedLocation?.location_id,
    );

    return (
        <View className="flex flex-col gap-4">
            <Text className="text-4xl font-bold text-white">Locations</Text>
            <Text className="text-white text-xl font-semibold opacity-75 mt-4">
                Select location
            </Text>
            <ListSelect
                itemNames={itemNames}
                itemFunctions={itemFunctions}
                selectedItem={selectedIndex}
                selectedTerm="Selected"
            />
        </View>
    );
};

export default LocationSettingsPage;
