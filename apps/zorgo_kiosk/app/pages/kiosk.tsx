"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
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
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

// Store imports
import { useOrderStore, useAppStore } from "../store";
import { formatCurrency, formatImageUrl } from "../lib/utils/formatters";

// Component imports
import ItemModal from "../components/ItemModal";
import PhoneNumberModal from "../components/PhoneNumberModal";

// Type imports
import type { MenuItemData, CategoryData } from "../interfaces";

export default function ZorgoKiosk() {
  const router = useRouter();

  // Store hooks
  const { 
    items: cartItems, 
    customer, 
    itemModal, 
    getTotalItems, 
    getTotalPrice,
    openItemModal,
    setCustomer 
  } = useOrderStore();
  
  const { 
    menuItems: allMenuItems, 
    categories: allCategories, 
    components: allComponents,
    menuStatus: restaurantDataStatus,
    menuError: restaurantDataError,
    franchiseId,
    fetchMenuItems,
    fetchCategories,
    fetchComponents 
  } = useAppStore();

  // Refs for scroll functionality
  const tapCount = useRef(0);
  const lastTapTime = useRef(0);
  const menuScrollRef = useRef<ScrollView>(null);
  const categoryPositions = useRef<{ [key: string]: number }>({});

  // Local state
  const [activeCategoryName, setActiveCategoryName] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [isLoadingUser, setIsLoadingUser] = useState(false);

  const totalCartItems = getTotalItems();
  const totalCartPrice = getTotalPrice();
  
  // ML recommendations removed - using static recommendations for now
  const recommendations: any[] = [];

  // Memoized data
  const filteredMenuItems = useMemo(
    () =>
      allMenuItems.filter((item) =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [allMenuItems, searchTerm]
  );

  const categoriesWithRecs = useMemo(() => {
    if (allCategories.length === 0 && allMenuItems.length > 0) {
      const fallbackCategories = [
        { category_id: 0, name: "All Items" } as CategoryData,
      ];
      if (recommendations.length > 0) {
        return [
          { category_id: -1, name: "Zorgo Recommendations" } as CategoryData,
          ...fallbackCategories,
        ];
      }
      return fallbackCategories;
    }

    if (recommendations.length === 0) return allCategories;
    return [
      { category_id: -1, name: "Zorgo Recommendations" } as CategoryData,
      ...allCategories,
    ];
  }, [allCategories, recommendations, allMenuItems]);

  // Effects
  useEffect(() => {
    if (franchiseId) {
      fetchMenuItems(franchiseId);
      fetchCategories(franchiseId);
      fetchComponents(franchiseId);
    }
  }, [franchiseId, fetchMenuItems, fetchCategories, fetchComponents]);

  // Event handlers
  const handleOpenItemModal = useCallback(
    (item: MenuItemData) => {
      openItemModal(item, "add");
    },
    [openItemModal]
  );

  const { closeItemModal: closeModal } = useOrderStore();
  const handleCloseItemModal = useCallback(() => {
    closeModal();
  }, [closeModal]);

  const scrollToCategory = useCallback((categoryName: string) => {
    const position = categoryPositions.current[categoryName];
    if (position !== undefined && menuScrollRef.current) {
      menuScrollRef.current.scrollTo({ y: position, animated: true });
    }
  }, []);

  const handleLogoTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapTime.current < 700) {
      tapCount.current += 1;
    } else {
      tapCount.current = 1;
    }
    lastTapTime.current = now;

    if (tapCount.current >= 10) {
      tapCount.current = 0;
      router.push("/pages/settings");
    }
  }, [router]);

  const handleScroll = useCallback(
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

  const handlePhoneSubmit = async (phoneNumber: string) => {
    setIsLoadingUser(true);
    try {
      // ML API removed - directly set customer info
      setCustomer({
        phone_number: phoneNumber,
        first_name: "",
        last_name: "",
      });

      if (franchiseId) {
        router.push({
          pathname: "/pages/swipe",
          params: {
            phoneNumber: phoneNumber,
            franchiseId: franchiseId.toString(),
          },
        });
      } else {
        Alert.alert("Error", "Franchise ID not available. Please try again.");
      }
    } catch (error) {
      console.error("Error initializing user:", error);
      Alert.alert(
        "Error",
        "Could not retrieve user information. Please try again."
      );
    } finally {
      setIsLoadingUser(false);
      setPhoneModalVisible(false);
    }
  };

  // Render functions
  const renderMenuItem = ({ item }: { item: MenuItemData }) => {
    const primaryVariant = item.variants[0];
    const displayPrice = primaryVariant?.price || 0;
    const displayImage = formatImageUrl(primaryVariant?.image, item.name);
    const isRecommendation = item.category_id === -1;

    return (
      <TouchableOpacity
        className={`bg-white rounded-xl mb-4 mx-1 border border-gray-200 active:opacity-80 w-[46%] ${
          isRecommendation ? "border-purple-300 shadow-lg" : ""
        }`}
        onPress={() => handleOpenItemModal(item)}
        activeOpacity={0.8}
      >
        {isRecommendation && (
          <View className="absolute top-2 right-2 z-10">
            <View className="bg-purple-600 px-2 py-1 rounded-full">
              <Text className="text-white text-xs font-bold">✨ For You</Text>
            </View>
          </View>
        )}
        <View className="aspect-video rounded-t-xl overflow-hidden">
          <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
            <Image
              source={{ uri: displayImage }}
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
            {formatCurrency(displayPrice)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCategorySection = (category: CategoryData) => {
    const categoryItems =
      category.category_id === -1
        ? recommendations.map(
            (rec) =>
              ({
                base_item_id: rec.item_id,
                franchise_id: franchiseId || 0,
                name: rec.name,
                category_id: -1,
                status_id: 1,
                variants: [
                  {
                    item_id: rec.item_id,
                    base_item_id: rec.item_id,
                    name: rec.name,
                    price: rec.price,
                    status_id: 1,
                    image: rec.image_url ? [rec.image_url] : [],
                  },
                ],
                rules: [],
              }) as MenuItemData
          )
        : category.category_id === 0
          ? filteredMenuItems
          : filteredMenuItems.filter(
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

  // Loading state
  if (restaurantDataStatus === "loading") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">
          Loading deliciousness...
        </Text>
      </SafeAreaView>
    );
  }

  // Error state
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
              fetchMenuItems(franchiseId);
              fetchCategories(franchiseId);
              fetchComponents(franchiseId);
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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f3f4f6" }}>
      <StatusBar barStyle="dark-content" backgroundColor="#f3f4f6" />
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
                {categoriesWithRecs.map((category) => (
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
                {categoriesWithRecs.map(renderCategorySection)}
              </ScrollView>

              {/* Cart Footer */}
              <View className="bg-white gap-4 p-6 flex md:flex-row justify-start md:justify-between border-t border-gray-200">
                <View className="flex-1">
                  <Text className="text-sm text-gray-600 mb-1">
                    {totalCartItems} {totalCartItems === 1 ? "item" : "items"}{" "}
                    in cart
                  </Text>
                  <Text className="text-3xl font-bold text-purple-600">
                    {formatCurrency(totalCartPrice)}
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
                    if (totalCartItems > 0) {
                      router.push("/pages/checkout");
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

        {/* Modals */}
        <ItemModal
          visible={!!itemModal}
          onClose={handleCloseItemModal}
        />

        <PhoneNumberModal
          visible={phoneModalVisible}
          onClose={() => setPhoneModalVisible(false)}
          onSubmit={handlePhoneSubmit}
          isLoading={isLoadingUser}
        />
      </View>
    </SafeAreaView>
  );
}
