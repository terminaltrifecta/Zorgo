import React, { useState } from "react";
import {
  View,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Dimensions,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn } from "react-native-reanimated";
import { router } from "expo-router";
import { useSelector } from "react-redux";
import { selectAndSaveLocationSecurely } from "../redux/slices/restaurantSlice";
import { setDisplayMainContent } from "../redux/slices/sessionSlice";
import { Location } from "../interfaces";
import { useAppDispatch, RootState } from "../redux/store";

const { height: screenHeight } = Dimensions.get("window");

const SettingsScreen = () => {
  const dispatch = useAppDispatch();
  const availableLocations = useSelector(
    (state: RootState) => state.restaurant.AvailableLocations
  );
  const selectedLocation = useSelector(
    (state: RootState) => state.restaurant.SelectedLocation
  );

  const handleLocationSelect = (location: Location) => {
    dispatch(selectAndSaveLocationSecurely(location));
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
                <TouchableOpacity
                  onPress={() => {
                    handleLocationSelect(item);
                    router.replace("../main/orders");
                  }}
                >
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

export default SettingsScreen;
