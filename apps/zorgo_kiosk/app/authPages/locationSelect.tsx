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
import { selectLocation } from "../redux/slices/restaurantSlice";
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

  const handleLocationSelect = (location: Location) => {
    dispatch(selectLocation(location));
    dispatch(setFranchiseId(location.franchise_id));
    dispatch(enableInterfacesThunk());
    dispatch(discoverPrintersThunk({ timeout: 5000 }));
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
                    <Text className="text-white font-medium">
                      {item.location_name}
                    </Text>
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
