import React from "react";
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
import { useSelector } from "react-redux";
import {
  selectLocation,
  fetchCategories,
  fetchMenuItems,
  fetchComponents,
} from "../redux/slices/restaurantSlice";
import { testCategoriesAccess } from "../services/stagingMenuService";
import { setFranchiseId } from "../redux/slices/sessionSlice";
import {
  enableInterfacesThunk,
  discoverPrintersThunk,
} from "../redux/slices/printSlice";
import { Location } from "../interfaces";
import { useAppDispatch, RootState } from "../redux/store";

const LocationSelectScreen = () => {
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams();
  const availableLocations = useSelector(
    (state: RootState) => state.restaurant.AvailableLocations
  );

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

    dispatch(selectLocation(location));
    dispatch(setFranchiseId(location.franchise_id));

    // Fetch menu data for the selected franchise
    if (location.franchise_id) {
      console.log(
        "LocationSelect: Starting menu data fetch for franchise:",
        location.franchise_id
      );
      
      try {
        const categoriesPromise = dispatch(fetchCategories(location.franchise_id));
        const itemsPromise = dispatch(fetchMenuItems(location.franchise_id));
        const componentsPromise = dispatch(fetchComponents(location.franchise_id));
        
        console.log("LocationSelect: Dispatched all fetch actions, waiting for results...");
        
        const [categoriesResult, itemsResult, componentsResult] = await Promise.all([
          categoriesPromise,
          itemsPromise,
          componentsPromise
        ]);
        
        console.log("LocationSelect: Categories fetch result:", categoriesResult);
        console.log("LocationSelect: Items fetch result:", itemsResult);
        console.log("LocationSelect: Components fetch result:", componentsResult);
        
        // Test direct categories access for debugging
        try {
          console.log("LocationSelect: Testing direct categories access...");
          await testCategoriesAccess(location.franchise_id);
        } catch (error) {
          console.error("LocationSelect: Categories test failed:", error);
        }
        
        // Check if all fetches were successful
        if (categoriesResult.type.endsWith('fulfilled') && 
            itemsResult.type.endsWith('fulfilled') && 
            componentsResult.type.endsWith('fulfilled')) {
          console.log("LocationSelect: All menu data fetched successfully");
          console.log("LocationSelect: Categories count:", Array.isArray(categoriesResult.payload) ? categoriesResult.payload.length : 0);
          console.log("LocationSelect: Items count:", Array.isArray(itemsResult.payload) ? itemsResult.payload.length : 0);
          console.log("LocationSelect: Components count:", Array.isArray(componentsResult.payload) ? componentsResult.payload.length : 0);
        } else {
          console.error("LocationSelect: One or more menu data fetches failed");
          console.error("LocationSelect: Categories:", categoriesResult.type);
          console.error("LocationSelect: Items:", itemsResult.type);
          console.error("LocationSelect: Components:", componentsResult.type);
        }
      } catch (error) {
        console.error("LocationSelect: Error fetching menu data:", error);
      }
    } else {
      console.error("LocationSelect: No franchise ID available for menu data fetch");
    }

    dispatch(enableInterfacesThunk());
    dispatch(discoverPrintersThunk({ timeout: 5000 }));
    
    console.log("LocationSelect: About to navigate to phone-lookup");
    if (params.from === "settings") {
      router.back();
    } else {
      router.replace("/main/phone-lookup");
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
