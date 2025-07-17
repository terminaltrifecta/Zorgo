import React, { useEffect } from "react";
import {
  View,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useAppStore } from "../store";
import { Location } from "../interfaces";

const LocationSelectScreen = () => {
  const {
    availableLocations,
    setSelectedLocation,
    setFranchiseId,
    fetchMenuItems,
    fetchCategories,
    fetchComponents,
    fetchAvailableLocations,
    discoverPrinters,
  } = useAppStore();

  const params = useLocalSearchParams();

  // Fetch available locations on component mount
  useEffect(() => {
    console.log("LocationSelect: Fetching available locations...");
    fetchAvailableLocations().catch((error) => {
      console.error("LocationSelect: Error fetching locations:", error);
    });
  }, [fetchAvailableLocations]);

  // Debug logging
  console.log(
    "LocationSelect: DEBUG - Available locations:",
    JSON.stringify(availableLocations, null, 2)
  );
  console.log(
    "LocationSelect: DEBUG - Number of locations:",
    availableLocations.length
  );

  const handleLocationSelect = async (location: Location) => {
    console.log(
      "LocationSelect: DEBUG - Selected location:",
      JSON.stringify(location, null, 2)
    );
    console.log("LocationSelect: DEBUG - Franchise ID:", location.franchise_id);

    setSelectedLocation(location);
    setFranchiseId(location.franchise_id);

    // Fetch menu data for the selected franchise
    if (location.franchise_id) {
      console.log(
        "LocationSelect: Starting menu data fetch for franchise:",
        location.franchise_id
      );

      try {
        await Promise.all([
          fetchCategories(location.franchise_id),
          fetchMenuItems(location.franchise_id),
          fetchComponents(location.franchise_id),
        ]);

        console.log("LocationSelect: All menu data fetched successfully");
      } catch (error) {
        console.error("LocationSelect: Error fetching menu data:", error);
      }
    } else {
      console.error(
        "LocationSelect: No franchise ID available for menu data fetch"
      );
    }

    // Start printer discovery
    discoverPrinters();

    console.log("LocationSelect: About to navigate to phoneLookup");
    if (params.from === "settings") {
      router.back();
    } else {
      router.replace("/pages/phoneLookup");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <Text className="bg-purple-600 text-white font-bold text-3xl text-center p-8">
        Select Location
      </Text>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="grid gap-4 p-4">
          <View className="flex flex-row items-center justify-center gap-2">
            <Ionicons name="storefront-outline" size={36} color="#7c3aed" />
            <Text className="text-xl font-semibold text-gray-800">
              Available Locations
            </Text>
          </View>

          <FlatList
            data={availableLocations}
            keyExtractor={(item) => item.location_id.toString()}
            renderItem={({ item }) => {
              return (
                <TouchableOpacity onPress={() => handleLocationSelect(item)}>
                  <View className="rounded-lg justify-between items-center flex flex-row bg-purple-600 p-4">
                    <Text className="text-white font-medium">{item.name}</Text>
                    <Ionicons name="chevron-forward" size={18} color="white" />
                  </View>
                </TouchableOpacity>
              );
            }}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View className="h-2" />}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default LocationSelectScreen;
