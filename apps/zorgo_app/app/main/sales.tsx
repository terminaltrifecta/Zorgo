import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { View, ScrollView, Text } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";

import { OrderCard } from "@/components/ui/OrderCard";
import { RootState, useAppSelector } from "../redux/store";
import { useSelector } from "react-redux";
import OrderPill from "@/components/ui/thePill";
import { store } from "../redux/store";
import { MenuItemData, Order } from "../interfaces";
import { FlatList } from "react-native";

const CategorySection = (category: String, items: MenuItemData) => {
  return (
    <View className="mb-6">
      <Text className="text-xl font-bold mb-3 px-4">{category}</Text>
      <FlatList
        data={Object.values(items)}
        renderItem={({ item }) => <></>}
        keyExtractor={(item) => item.id.toString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        className="pb-2"
      />
    </View>
  );
};

const OrdersScreen = () => {
  const categories = useAppSelector(
    (state: RootState) => state.restaurant.Categories,
  );
  const items = useAppSelector(
    (state: RootState) => state.restaurant.MenuItems,
  );

  return (
    <SafeAreaView
      className="flex-1 bg-white"
      edges={["bottom", "left", "right"]}
    >
      {/*header*/}
      <Text className="bg-purple-600 text-white font-bold text-3xl text-center p-8">
        Sales
      </Text>
      {/*sidebar*/}
      <View className="flex h-full max-w-76 bg-black absolute right-0 ">
        <View className="w-full">
          <Text className="p-6 mt-4 text-4xl font-extrabold text-white">
            Sale
          </Text>
        </View>

        <View className="w-full flex-row justify-between items-center p-4 pb-6"></View>
      </View>
      <GestureHandlerRootView className="flex-1"></GestureHandlerRootView>
    </SafeAreaView>
  );
};

export default OrdersScreen;
