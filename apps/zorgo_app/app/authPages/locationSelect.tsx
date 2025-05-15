import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  Modal,
  FlatList,
  ScrollView,
  Dimensions,
  Text,
} from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { router } from "expo-router";
import { useSelector } from "react-redux";
import { selectLocation } from "../redux/slices/restaurantSlice";
import { setDisplayMainContent } from "../redux/slices/sessionSlice";
import { Location } from "../interfaces";
import { useAppDispatch, RootState } from "../redux/store";

const { height: screenHeight } = Dimensions.get("window");

const SettingsScreen = () => {
  const dispatch = useAppDispatch();
  const availableLocations = useSelector(
    (state: RootState) => state.restaurant.AvailableLocations,
  );
  const selectedLocation = useSelector(
    (state: RootState) => state.restaurant.SelectedLocation,
  );
  const [isModalRendered, setIsModalRendered] = useState(false);
  const [locationModalVisible, setLocationModalVisible] = useState(false);

  const openModal = () => {
    setLocationModalVisible(true);
    setIsModalRendered(true);
  };

  function closeModal() {
    setLocationModalVisible(false);
    setIsModalRendered(false);
  }

  const handleLocationSelect = (location: Location) => {
    closeModal();
    dispatch(selectLocation(location));
  };

  return (
    <SafeAreaView edges={["left", "right"]}>
      <Text className="bg-purple-600 text-white font-bold text-3xl text-center p-8">
        Select Location
      </Text>

      <ScrollView showsVerticalScrollIndicator={false} className="p-4">
        <Animated.View entering={FadeIn.duration(300)}>
          <View className="gap-4">
            <View className="flex flex-row items-center justify-center p-4 px-8 gap-4">
              <Ionicons name="storefront-outline" size={36} />
              <FlatList
                className="grid"
                data={availableLocations}
                keyExtractor={(item) => item.location_id.toString()}
                renderItem={({ item }) => {
                  const isSelected =
                    selectedLocation?.location_id === item.location_id;
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        handleLocationSelect(item);
                        router.push("../main/orders");
                      }}
                    >
                      <View className="justify-between items-center flex flex-row bg-purple-600 p-4 rounded-lg h-full">
                        <Text className="text-white">{item.location_name}</Text>
                        <Ionicons
                          className="text-white"
                          name="chevron-forward"
                          size={18}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default SettingsScreen;
