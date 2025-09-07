import React, { useEffect } from "react";
import {
  View,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Text,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useAppStore } from "../store/useAppStore";
import { Location } from "../interfaces";

const LocationSelectScreen = () => {
  const { availableLocations, fetchAvailableLocations, setSelectedLocation } =
    useAppStore();

  const params = useLocalSearchParams();

  // Fetch available locations on component mount
  useEffect(() => {
    fetchAvailableLocations().catch(() => {
      Alert.alert('Error', 'Failed to fetch available locations. Please try again.');
    });
  }, [fetchAvailableLocations]);



  const handleLocationSelect = async (location: Location) => {
    if (!location.location_id) {
      Alert.alert('Error', 'Invalid location selected. Please try again.');
      return;
    }

    try {
      await setSelectedLocation(location);
      
      if (params.from === "settings") {
        router.back();
      } else {
        router.replace("/pages/phoneLookup");
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to set location. Please try again.');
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
            keyExtractor={(item) => item.location_id?.toString() || ""}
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
