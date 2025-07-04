"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  FlatList,
  SafeAreaView,
  StatusBar,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import { router, useRouter } from "expo-router";

// Redux Imports
import { useAppDispatch, useAppSelector } from "../redux/store";
import {
  fetchMenuItems,
  fetchCategories,
  fetchModifications as fetchAllModifications,
  fetchComponents,
} from "../redux/slices/restaurantSlice";
import {
  startItemCustomization,
  clearItemCustomization,
  selectCartTotalItems,
  selectCartTotalPrice,
} from "../redux/slices/salesSlice";

// Interface Imports
import type { MenuItemData, CategoryData, Modification } from "../interfaces";

export default function ZorgoKiosk() {
  const dispatch = useAppDispatch();
  const router = useRouter();

  // Refs for tap gesture
  const tapCount = useRef(0);
  const lastTapTime = useRef(0);
  const menuScrollRef = useRef<ScrollView>(null);
  const categoryPositions = useRef<{ [key: string]: number }>({});
  const categoryLinkLayouts = useRef<{
    [key: string]: { y: number; height: number };
  }>({});

  // Local UI state
  const [activeCategoryName, setActiveCategoryName] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Get data from Redux store
  const {
    MenuItems: allMenuItems,
    Categories: allCategories,
    status: restaurantDataStatus,
    error: restaurantDataError,
  } = useAppSelector((state) => state.restaurant);

  const { workingOrder, itemCustomization } = useAppSelector(
    (state) => state.sales
  );
  const { franchiseId } = useAppSelector((state) => state.session);
  const cartItems = workingOrder.items;

  // Selectors for derived data
  const totalCartItems = useAppSelector(selectCartTotalItems);
  const totalCartPrice = useAppSelector(selectCartTotalPrice);

  // Filter menu items based on search term
  const filteredMenuItems = React.useMemo(
    () =>
      allMenuItems.filter((item) =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [allMenuItems, searchTerm]
  );

  // Fetch initial data from Supabase via Redux thunks
  useEffect(() => {
    if (franchiseId) {
      console.log("Kiosk: Fetching data for franchise:", franchiseId);
      dispatch(fetchMenuItems(franchiseId));
      dispatch(fetchCategories(franchiseId));
      dispatch(fetchAllModifications());
      dispatch(fetchComponents(franchiseId));
    }
  }, [dispatch, franchiseId]);

  // --- Item Customization Modal Handlers ---
  const openItemModal = React.useCallback(
    (item: MenuItemData) => {
      dispatch(startItemCustomization({ menuItem: item, mode: "add" }));
    },
    [dispatch]
  );

  const closeModal = React.useCallback(() => {
    dispatch(clearItemCustomization());
  }, [dispatch]);

  // --- Scroll and Category Navigation ---
  const scrollToCategory = React.useCallback((categoryName: string) => {
    const position = categoryPositions.current[categoryName];
    if (position !== undefined && menuScrollRef.current) {
      menuScrollRef.current.scrollTo({ y: position, animated: true });
    }
  }, []);

  const handleLogoTap = React.useCallback(() => {
    const now = Date.now();
    if (now - lastTapTime.current < 700) {
      tapCount.current += 1;
    } else {
      tapCount.current = 1;
    }
    lastTapTime.current = now;

    if (tapCount.current >= 10) {
      tapCount.current = 0;
      router.push("/main/settings");
    }
  }, [router]);

  // Memoize the scroll handler to prevent recreating it on every render
  const handleScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const scrollY = event.nativeEvent.contentOffset.y;
      let newActiveCatName =
        allCategories.length > 0 ? allCategories[0].name : "";
      const scrollOffset = scrollY + 20;

      for (const category of allCategories) {
        const position = categoryPositions.current[category.name];
        if (position !== undefined && position <= scrollOffset) {
          newActiveCatName = category.name;
        }
      }

      if (newActiveCatName !== activeCategoryName) {
        setActiveCategoryName(newActiveCatName);
      }
    },
    [allCategories, activeCategoryName]
  );

  // --- UI Rendering Functions ---
  const renderMenuItem = ({ item }: { item: MenuItemData }) => {
    // Get the primary variant (first one) for display
    const primaryVariant = item.variants[0];
    const displayPrice = primaryVariant?.price || 0;
    const displayImage =
      primaryVariant?.image && primaryVariant.image.length > 0
        ? primaryVariant.image[0]
        : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.name)}`;

    return (
      <TouchableOpacity
        className="bg-white rounded-xl mb-4 mx-1 border border-gray-200 active:opacity-80 w-[46%]"
        onPress={() => openItemModal(item)}
        activeOpacity={0.8}
      >
        <View className="aspect-video rounded-t-xl overflow-hidden">
          <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
            <Image
              source={{
                uri: displayImage,
              }}
              className="w-full h-full opacity-80"
              resizeMode="stretch"
            />
          </LinearGradient>
        </View>
        <View className="p-2 h-[60px] flex flex-col justify-between">
          <Text
            className="text-sm font-semibold text-gray-800 flex-shrink mr-2"
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {item.name}
          </Text>
          <Text className="text-base font-bold text-purple-600 mt-1 self-end">
            ${displayPrice.toFixed(2)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCategorySection = (category: CategoryData) => {
    const categoryItems = filteredMenuItems.filter(
      (item) => item.category_id === category.category_id
    );
    if (categoryItems.length === 0 && searchTerm.length > 0) return null;
    if (
      categoryItems.length === 0 &&
      searchTerm.length === 0 &&
      restaurantDataStatus === "succeeded" &&
      allMenuItems.length > 0
    )
      return null;

    return (
      <View
        key={category.category_id}
        onLayout={(event) => {
          categoryPositions.current[category.name] = event.nativeEvent.layout.y;
        }}
        className="mb-8"
      >
        <Text className="text-2xl font-bold text-gray-800 mb-4">
          {category.name}
        </Text>
        {categoryItems.length > 0 ? (
          <FlatList
            data={categoryItems}
            renderItem={renderMenuItem}
            keyExtractor={(item) => item.base_item_id.toString()}
            numColumns={2}
            scrollEnabled={false}
            columnWrapperStyle={{ justifyContent: "space-between" }}
          />
        ) : (
          searchTerm.length === 0 && (
            <Text className="text-gray-500 p-4">
              No items in this category currently.
            </Text>
          )
        )}
      </View>
    );
  };

  // UI for loading and error states
  if (restaurantDataStatus === "loading") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">
          Loading deliciousness...
        </Text>
      </SafeAreaView>
    );
  }

  if (restaurantDataStatus === "failed") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center p-4">
        <Text className="text-xl text-red-600 text-center">
          Could not load menu data.
        </Text>
        <Text className="text-center mb-4">{restaurantDataError}</Text>
        <TouchableOpacity
          onPress={() => {
            if (franchiseId) {
              dispatch(fetchMenuItems(franchiseId));
              dispatch(fetchCategories(franchiseId));
              dispatch(fetchAllModifications());
              dispatch(fetchComponents(franchiseId));
            }
          }}
          className="bg-purple-500 p-3 rounded-lg mt-2"
        >
          <Text className="text-white font-semibold">Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1">
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View className="flex-1 bg-[#F3E8FF]">
        <View className="flex-1 bg-white overflow-hidden border border-gray-200 rounded-t-xl">
          {/* Header */}
          <View className="bg-black p-6 flex-row items-center justify-between">
            <TouchableOpacity onPress={handleLogoTap}>
              <Text className="text-4xl font-bold text-white">Zorgo</Text>
            </TouchableOpacity>
            <View className="flex-1 max-w-lg mx-8">
              <View className="relative">
                <Ionicons
                  name="search"
                  size={20}
                  color="#9CA3AF"
                  className="absolute left-3 top-3 z-10"
                />
                <TextInput
                  className="bg-white text-black border-2 border-purple-200 rounded-full py-3 pl-10 pr-4 text-lg"
                  placeholder="Search all items"
                  value={searchTerm}
                  onChangeText={setSearchTerm}
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>
          </View>

          <View className="flex-1 flex-row">
            {/* Categories Sidebar */}
            <View className="w-48 md:w-64 bg-gray-50 border-r border-gray-200">
              <ScrollView className="p-6" showsVerticalScrollIndicator={false}>
                {allCategories.map((category) => (
                  <TouchableOpacity
                    key={category.category_id}
                    className={`w-full p-3 rounded-lg mb-2 transition-all duration-200 ${
                      activeCategoryName === category.name
                        ? "bg-purple-100 border-r-4 border-purple-600"
                        : "border-r-4 border-transparent"
                    }`}
                    onPress={() => scrollToCategory(category.name)}
                  >
                    <Text
                      className={`text-xl font-bold ${
                        activeCategoryName === category.name
                          ? "text-purple-600"
                          : "text-gray-700"
                      }`}
                    >
                      {category.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Menu Items */}
            <View className="flex-1">
              <ScrollView
                ref={menuScrollRef}
                className="flex-1 p-6"
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
              >
                {restaurantDataStatus === "succeeded" &&
                  allCategories.length === 0 && (
                    <Text className="text-center text-gray-500 p-8">
                      No categories found.
                    </Text>
                  )}
                {allCategories.map(renderCategorySection)}
              </ScrollView>

              {/* Cart Footer */}
              <View className="bg-white gap-4 p-6 flex md:flex-row justify-start md:justify-between border-t border-gray-200">
                <View className="flex-1">
                  <Text className="text-sm text-gray-600 mb-1">
                    {totalCartItems} {totalCartItems === 1 ? "item" : "items"}{" "}
                    in cart
                  </Text>
                  <Text className="text-3xl font-bold text-purple-600">
                    ${totalCartPrice.toFixed(2)}
                  </Text>
                </View>
                <TouchableOpacity
                  className={`px-12 py-4 rounded-xl flex-row items-center min-w-[200px] justify-center ${
                    totalCartItems === 0
                      ? "bg-gray-300"
                      : "bg-purple-600 active:bg-purple-700"
                  }`}
                  disabled={totalCartItems === 0}
                  onPress={() => {
                    if (workingOrder.items.length > 0) {
                      router.push("/main/checkout");
                    }
                  }}
                >
                  <Ionicons name="bag" size={24} color="white" />
                  <Text className="text-white text-xl font-semibold ml-3">
                    Checkout
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Item Customization Modal */}
        <ItemCustomizationModal
          visible={!!itemCustomization}
          onClose={closeModal}
        />
      </View>
    </SafeAreaView>
  );
}
