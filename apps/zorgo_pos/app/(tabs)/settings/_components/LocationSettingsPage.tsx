import { LocationStore } from "@zorgo/universal/store";
import React from "react";
import { View, Text, Pressable } from "react-native";
import ListSelect from "./ListSelect";
import { DeviceStore } from "@zorgo/native/store";

const LocationSettingsPage = () => {
    const device = DeviceStore((state) => state.device);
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
            {device && locations.length === 0 ? (
                <View className="gap-3">
                    <Text className="text-white text-lg opacity-75">
                        No location found for this device.
                    </Text>
                    <Pressable
                        onPress={() => {
                            if (!device.location_id) return;
                            void LocationStore.getState().initialize({ locationId: device.location_id });
                        }}
                        className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[200px] p-3"
                        style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
                    >
                        <Text className="text-white text-xl font-bold text-center">
                            Refresh locations
                        </Text>
                    </Pressable>
                </View>
            ) : null}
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
