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
  Pressable, // Switched to Pressable for stability
  ScrollView,
  Image,
  SafeAreaView,
  StatusBar,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated"; // Import Reanimated hooks

// Store imports
import { useOrderStore } from "../store/useOrderStore";
import { useAppStore } from "../store/useAppStore";
import { formatCurrency, formatImageUrl } from "../lib/utils/formatters";

// Component imports
import ItemModal from "../components/ItemModal";
import PhoneNumberModal from "../components/PhoneNumberModal";

// Type imports
import type { Category, BaseMenuItem } from "../interfaces";
import type { AppState } from "../store/useAppStore";

// Create an animated version of Pressable
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// A stable, animated category button component
const CategoryButton = ({ category, activeCategoryName, onPress }: any) => {
  const isActive = category.name === activeCategoryName;

  // useAnimatedStyle correctly handles animations off the main thread
  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: withTiming(isActive ? 1.05 : 1, { duration: 200 }) },
      ],
      backgroundColor: withTiming(isActive ? "#8B5CF6" : "#FFFFFF", {
        duration: 200,
      }),
      shadowOpacity: withTiming(isActive ? 0.2 : 0, { duration: 300 }),
    };
  });

  return (
    <AnimatedPressable
      onPress={onPress}
      className="w-full p-4 rounded-xl mb-2 shadow-md"
      style={animatedContainerStyle}
    >
      <Text
        className={`text-lg font-bold leading-tight ${
          isActive ? "text-white" : "text-gray-700"
        }`}
      >
        {category.name}
      </Text>
    </AnimatedPressable>
  );
};

export default function ZorgoKiosk() {
  const router = useRouter();

  // Store hooks
  const {
    order,
    getTotalItems,
    getTotalPrice,
    getTax,
    getFinalTotal,
    setCustomer,
    clearCustomer,
    fetchCustomerData,
    clearCart,
  } = useOrderStore();
  const {
    menuItems: allMenuItems,
    categories: allCategories,
    menuStatus: restaurantDataStatus,
    menuError: restaurantDataError,
    franchiseId,
    fetchMenuItems,
    fetchCategories,
    fetchComponents,
    fetchRules,
  } = useAppStore() as unknown as {
    menuItems: BaseMenuItem[];
  } & Omit<AppState, "menuItems">;

  // Refs
  const tapCount = useRef(0);
  const lastTapTime = useRef(0);
  const menuScrollRef = useRef<ScrollView>(null);
  const categoryPositions = useRef<{ [key: string]: number }>({});
  const scrollTimeoutRef = useRef<NodeJS.Timeout>();

  // State
  const [activeCategoryName, setActiveCategoryName] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [isScrolling, setIsScrolling] = useState(false);

  // Memoized values
  const totalCartItems = useMemo(() => getTotalItems(), [order.items]);
  const finalTotal = useMemo(() => {
    console.log("finalTotal", getFinalTotal());
    return getFinalTotal();
  }, [order.items]);

  const categoriesWithRecs = useMemo(() => {
    // For now, no special "recommendations" category
    return allCategories;
  }, [allCategories]);

  // Effects
  useEffect(() => {
    if (franchiseId && restaurantDataStatus === "idle") {
      const loadData = async () => {
        await Promise.all([
          fetchMenuItems(franchiseId),
          fetchCategories(franchiseId),
          fetchComponents(franchiseId),
          fetchRules(franchiseId),
        ]);
      };
      loadData().catch(console.error);
    }
  }, [franchiseId, restaurantDataStatus]);

  useEffect(() => {
    if (categoriesWithRecs.length > 0 && !activeCategoryName) {
      setActiveCategoryName(categoriesWithRecs[0].name);
    }
  }, [categoriesWithRecs]);

  // Callbacks
  const handleOpenItemModal = useCallback((baseItem: BaseMenuItem) => {
    setSelectedItem(baseItem);
    setItemModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => setItemModalVisible(false), []);

  const scrollToCategory = useCallback((categoryName: string) => {
    if (!menuScrollRef.current) return;
    const position = categoryPositions.current[categoryName];
    if (typeof position === "number") {
      setIsScrolling(true);
      menuScrollRef.current.scrollTo({ y: position - 20, animated: true });
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => setIsScrolling(false), 500);
    }
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (isScrolling) return;
      const scrollY = event.nativeEvent.contentOffset.y;
      const scrollOffset = scrollY + 150; // Offset for better accuracy

      let newActiveCatName = activeCategoryName;
      for (const category of categoriesWithRecs) {
        const position = categoryPositions.current[category.name];
        if (typeof position === "number" && position <= scrollOffset) {
          newActiveCatName = category.name;
        }
      }
      if (newActiveCatName !== activeCategoryName) {
        setActiveCategoryName(newActiveCatName);
      }
    },
    [isScrolling, categoriesWithRecs, activeCategoryName]
  );

  // Render Functions
  const renderBaseItem = ({ item }: { item: BaseMenuItem }) => (
    <Pressable
      key={item.base_item_id}
      className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden"
      onPress={() => handleOpenItemModal(item)}
    >
      <Image
        source={{ uri: formatImageUrl([], item.name) }}
        className="w-full aspect-[5/3] bg-gray-200"
        resizeMode="cover"
      />
      <View className="p-4">
        <Text
          className="text-base font-bold text-gray-900 mb-2"
          numberOfLines={2}
        >
          {item.name}
        </Text>
        <Text className="text-lg font-bold text-purple-600">
          {formatCurrency((item.items?.[0]?.price ?? 0) / 100)}
        </Text>
      </View>
    </Pressable>
  );

  const renderCategorySection = (category: Category) => {
    const categoryItems = allMenuItems.filter(
      (item) =>
        item.category_id === category.categoryId &&
        item.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    if (categoryItems.length === 0) return null;
    return (
      <View
        key={category.categoryId}
        onLayout={(e) => {
          categoryPositions.current[category.name] = e.nativeEvent.layout.y;
        }}
        className="mb-12"
      >
        <Text className="text-3xl font-bold text-gray-900 mb-6">
          {category.name}
        </Text>
        <View className="flex-row flex-wrap">
          {categoryItems.map((item, index) => (
            <View key={item.base_item_id} className="w-1/3 p-2">
              {renderBaseItem({ item })}
            </View>
          ))}
        </View>
      </View>
    );
  };

  if (restaurantDataStatus === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text className="text-xl text-purple-600 font-semibold">
          Loading Kiosk...
        </Text>
      </View>
    );
  }

  // Main Render
  return (
    <>
      <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />
      <View className="flex-1 flex-row">
        {/* Sidebar */}
        <View className="w-56 bg-gray-50 border-r border-gray-200 flex flex-col">
          <View className="p-6">
            <Text className="text-4xl font-black text-purple-600">Zorgo</Text>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
            <View className="p-4">
              {categoriesWithRecs.map((cat) => (
                <CategoryButton
                  key={cat.categoryId}
                  category={cat}
                  activeCategoryName={activeCategoryName}
                  onPress={() => {
                    setActiveCategoryName(cat.name);
                    scrollToCategory(cat.name);
                  }}
                />
              ))}
            </View>
          </ScrollView>
          <View className="p-4 border-t border-gray-200">
            <Pressable
              onPress={() => {
                clearCart();
                clearCustomer();
                router.push("/pages/phoneLookup");
              }}
              className="flex-row items-center justify-center bg-purple-50 rounded-xl p-3"
            >
              <Ionicons name="log-out-outline" size={18} color="#7c3aed" />
              <Text className="ml-2 text-purple-600 font-medium">Exit</Text>
            </Pressable>
          </View>
        </View>

        {/* Main Content */}
        <View className="flex-1 flex flex-col">
          <View className="p-6 border-b border-gray-200">
            <View className="relative">
              <Ionicons
                name="search"
                size={20}
                color="#9CA3AF"
                className="absolute left-3 top-3.5 z-10"
              />
              <TextInput
                className="bg-gray-100 rounded-xl h-12 pl-10 pr-4 text-base"
                placeholder="Search menu..."
                value={searchTerm}
                onChangeText={setSearchTerm}
              />
            </View>
          </View>

          <ScrollView
            ref={menuScrollRef}
            onScroll={handleScroll}
            scrollEventThrottle={32}
            showsVerticalScrollIndicator={false}
          >
            <View className="p-6">
              {categoriesWithRecs.map(renderCategorySection)}
            </View>
          </ScrollView>

          {/* Cart Footer */}
          {totalCartItems > 0 && (
            <View className="p-4 bg-white shadow-2xl">
              <View className="flex-row justify-between items-center">
                <View>
                  <Text className="text-lg font-bold">
                    {totalCartItems} Items in Cart
                  </Text>
                  <Text className="text-2xl font-black text-purple-700">
                    {formatCurrency(finalTotal)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push("/pages/checkout")}
                  className="bg-purple-600 px-10 py-4 rounded-xl shadow-lg"
                >
                  <Text className="text-white text-lg font-semibold">
                    Checkout
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>

      <ItemModal
        visible={itemModalVisible}
        onClose={handleCloseModal}
        menuItem={selectedItem}
        mode="add"
      />
    </>
  );
}
