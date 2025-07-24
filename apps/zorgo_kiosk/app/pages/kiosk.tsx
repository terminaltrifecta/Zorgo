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
import { useOrderStore } from "../store/useOrderStore";
import { useAppStore } from "../store/useAppStore";
import { formatCurrency, formatImageUrl } from "../lib/utils/formatters";

// Component imports
import ItemModal from "../components/ItemModal";
import PhoneNumberModal from "../components/PhoneNumberModal";

// Type imports
import type { Category, BaseMenuItem, ItemVariant } from "../interfaces";
import type { AppState } from "../store/useAppStore";

export default function ZorgoKiosk() {
  const router = useRouter();

  // Store hooks
  const { 
    order,
    addItem,
    updateItem,
    removeItem,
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
    components: allComponents,
    rules: allRules,
    menuStatus: restaurantDataStatus,
    menuError: restaurantDataError,
    franchiseId,
    fetchMenuItems,
    fetchCategories,
    fetchComponents,
    fetchRules
  } = useAppStore() as unknown as {
    menuItems: BaseMenuItem[];
  } & Omit<AppState, 'menuItems'>;

  // Refs for scroll functionality
  const tapCount = useRef(0);
  const lastTapTime = useRef(0);
  const menuScrollRef = useRef<ScrollView>(null);
  const categoryPositions = useRef<{ [key: string]: number }>({});

  // Local state
  const [activeCategoryName, setActiveCategoryName] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);

  const totalCartItems = useMemo(() => getTotalItems(), [order.items]);
  const totalCartPrice = useMemo(() => getTotalPrice(), [order.items]);
  const tax = useMemo(() => getTax(), [order.items]);
  const finalTotal = useMemo(() => getFinalTotal(), [order.items]);
  
  // ML recommendations removed - using static recommendations for now
  const recommendations: any[] = [];

  // Memoized data
  const categoriesWithRecs = useMemo(() => {
    if (allCategories.length === 0 && allMenuItems.length > 0) {
      const fallbackCategories = [
        { categoryId: 0, name: "All Items" } as Category,
      ];
      if (recommendations.length > 0) {
        return [
          { categoryId: -1, name: "Zorgo Recommendations" } as Category,
          ...fallbackCategories,
        ];
      }
      return fallbackCategories;
    }

    if (recommendations.length === 0) return allCategories;
    return [
      { categoryId: -1, name: "Zorgo Recommendations" } as Category,
      ...allCategories,
    ];
  }, [allCategories, recommendations, allMenuItems]);

  // Effects
  useEffect(() => {
    if (franchiseId) {
      const loadMenuData = async () => {
        await fetchMenuItems(franchiseId);
        await fetchCategories(franchiseId);
        await fetchComponents(franchiseId);
        // Fetch rules after menu items are loaded
        await fetchRules(franchiseId);
      };
      loadMenuData();
    }
  }, [franchiseId, fetchMenuItems, fetchCategories, fetchComponents, fetchRules]);

  // Initialize active category when categories load
  useEffect(() => {
    if (categoriesWithRecs.length > 0 && !activeCategoryName) {
      setActiveCategoryName(categoriesWithRecs[0].name);
    }
  }, [categoriesWithRecs, activeCategoryName]);

  // Event handlers
  const handleOpenItemModal = useCallback(
    (baseItem: BaseMenuItem) => {
      // Pass the entire base item to the modal for variant/rule handling
      setSelectedItem(baseItem);
      setItemModalVisible(true);
    },
    [allMenuItems, allRules]
  );

  const handleCloseModal = useCallback(() => {
    setSelectedItem(null);
    setItemModalVisible(false);
  }, []);

  const scrollToCategory = useCallback((categoryName: string) => {
    const position = categoryPositions.current[categoryName];
    if (position !== undefined && menuScrollRef.current) {
      menuScrollRef.current.scrollTo({ y: position - 50, animated: true });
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
        categoriesWithRecs.length > 0 ? categoriesWithRecs[0].name : "";
      const scrollOffset = scrollY + 150;

      for (const category of categoriesWithRecs) {
        const position = categoryPositions.current[category.name];
        if (position !== undefined && position <= scrollOffset) {
          newActiveCatName = category.name;
        }
      }

      if (newActiveCatName !== activeCategoryName) {
        setActiveCategoryName(newActiveCatName);
      }
    },
    [categoriesWithRecs, activeCategoryName]
  );

  const handlePhoneSubmit = async (phoneNumber: string) => {
    setIsLoadingUser(true);
    try {
      const customer = await fetchCustomerData(Number(phoneNumber));
      if (customer) {
        setCustomer(customer);
      }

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
  const renderBaseItem = ({ item }: { item: BaseMenuItem }) => {
    // For display, use the first variant's price or show price range
    const variants = item.items || [];
    let displayPrice = 0;
    let priceText = "";
    
    if (variants.length === 1) {
      displayPrice = variants[0].price / 100;
      priceText = formatCurrency(displayPrice);
    } else if (variants.length > 1) {
      const prices = variants.map(v => v.price / 100).sort((a, b) => a - b);
      const minPrice = prices[0];
      const maxPrice = prices[prices.length - 1];
      if (minPrice === maxPrice) {
        priceText = formatCurrency(minPrice);
      } else {
        priceText = `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice)}`;
      }
    }

    const displayImage = formatImageUrl([], item.name);
    const isRecommendation = item.category_id === -1;

    return (
      <TouchableOpacity
        key={item.base_item_id}
        className={`bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden ${
          isRecommendation ? "border-purple-200 shadow-lg" : "border-gray-100"
        }`}
        onPress={() => handleOpenItemModal(item)}
        activeOpacity={0.95}
        style={{
          shadowColor: isRecommendation ? '#A855F7' : '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isRecommendation ? 0.2 : 0.1,
          shadowRadius: 8,
          elevation: isRecommendation ? 8 : 4,
        }}
      >
        {isRecommendation && (
          <View className="absolute top-3 right-3 z-10">
            <LinearGradient
              colors={['#A855F7', '#9333EA']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              className="px-3 py-1 rounded-full shadow-lg"
            >
              <View className="flex-row items-center">
                <Ionicons name="sparkles" size={12} color="white" />
                <Text className="text-white text-xs font-bold ml-1">For You</Text>
              </View>
            </LinearGradient>
          </View>
        )}
        {variants.length > 1 && (
          <View className="absolute top-3 left-3 z-10">
            <LinearGradient
              colors={['#A855F7', '#9333EA']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              className="px-3 py-1 rounded-full shadow-lg"
            >
              <Text className="text-white text-xs font-bold">{variants.length} options</Text>
            </LinearGradient>
          </View>
        )}
        <View className="aspect-[5/3] rounded-t-3xl overflow-hidden">
          <LinearGradient
            colors={['#F3F4F6', '#E5E7EB', '#D1D5DB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="flex-1 items-center justify-center"
          >
            <Ionicons name="camera" size={32} color="#9CA3AF" />
            <Image
              source={{ uri: displayImage }}
              className="absolute inset-0 w-full h-full opacity-90"
              resizeMode="cover"
              onError={() => {
                // Image failed to load, keep showing placeholder
              }}
            />
          </LinearGradient>
        </View>
        <View className="p-4">
          <Text className="text-base font-bold text-gray-900 mb-2 leading-tight" numberOfLines={2}>
            {item.name}
          </Text>
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-bold text-purple-600 leading-tight">{priceText}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCategorySection = (category: { categoryId: number; name: string }) => {
    let categoryItems: BaseMenuItem[] = [];
    
    if (category.categoryId === -1) {
      // Recommendations - convert to BaseMenuItem format
      categoryItems = recommendations.map((rec): BaseMenuItem => ({
        base_item_id: rec.itemId,
        name: rec.name,
        category_id: -1,
        franchise_id: 0,
        items: [{
          item_id: rec.itemId,
          name: rec.name,
          price: rec.price * 100 // Convert to cents
        }]
      }));
    } else if (category.categoryId === 0) {
      // All items
      categoryItems = allMenuItems;
    } else {
      // Filter by specific category
      categoryItems = allMenuItems.filter(baseItem => baseItem.category_id === category.categoryId);
    }

    // Apply search filter
    if (searchTerm.length > 0) {
      categoryItems = categoryItems.filter(baseItem => 
        baseItem.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        baseItem.items?.some(item => item.name?.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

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
        key={category.categoryId}
        onLayout={(event) => {
          categoryPositions.current[category.name] = event.nativeEvent.layout.y;
        }}
        className="mb-12"
      >
        <View className="flex-row items-center mb-6">
          <View className="w-1 h-8 bg-purple-600 rounded-full mr-4" />
          <Text className="text-3xl font-bold text-gray-900">{category.name}</Text>
        </View>
        <View className="flex-row flex-wrap justify-start">
          {categoryItems.map((baseItem: BaseMenuItem, index) => (
            <View 
              key={baseItem.base_item_id} 
              style={{ 
                width: '31%', 
                marginBottom: 20,
                marginRight: index % 3 === 2 ? 0 : '3.5%'
              }}
            >
              {renderBaseItem({ item: baseItem })}
            </View>
          ))}
        </View>
      </View>
    );
  };

  // Loading state
  if (restaurantDataStatus === "loading") {
    return (
      <SafeAreaView className="flex-1">
        <LinearGradient
          colors={['#F3E8FF', '#FFFFFF', '#F3E8FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="flex-1 items-center justify-center"
        >
          <View className="items-center">
            <View className="w-16 h-16 border-4 border-purple-200 border-t-purple-600 rounded-full mb-4"
                  style={{
                    transform: [{ rotate: '0deg' }]
                  }} />
            <Text className="text-2xl font-semibold text-purple-600">Loading deliciousness...</Text>
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  // Error state
  if (restaurantDataStatus === "failed") {
    return (
      <SafeAreaView className="flex-1">
        <LinearGradient
          colors={['#F3E8FF', '#FFFFFF', '#F3E8FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="flex-1 items-center justify-center p-4"
        >
          <View className="bg-white rounded-2xl p-6 shadow-lg border border-red-200 max-w-md">
            <Text className="text-xl text-red-600 text-center mb-2 font-bold">Could not load menu data.</Text>
            <Text className="text-center mb-4 text-red-500">{restaurantDataError}</Text>
            <TouchableOpacity
              onPress={() => {
                if (franchiseId) {
                  fetchMenuItems(franchiseId);
                  fetchCategories(franchiseId);
                  fetchComponents(franchiseId);
                }
              }}
              className="bg-purple-600 p-4 rounded-xl"
              activeOpacity={0.8}
            >
              <Text className="text-white font-semibold text-center text-lg">Try Again</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F3E8FF' }}>
      <StatusBar barStyle="dark-content" backgroundColor="#F3E8FF" />
      <LinearGradient
        colors={['#F3E8FF', '#FFFFFF', '#F3E8FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="flex-1"
      >
        <View className="flex-1 bg-white/80 overflow-hidden border border-gray-100 rounded-t-3xl shadow-2xl" 
              style={{
                shadowColor: '#A855F7',
                shadowOffset: { width: 0, height: -4 },
                shadowOpacity: 0.1,
                shadowRadius: 12,
                elevation: 20,
              }}>
          
          {/* Header */}
          <LinearGradient
            colors={['#FFFFFF', '#F9F7FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            className="p-6 flex-row items-center justify-between border-b border-purple-100"
          >
            <TouchableOpacity onPress={handleLogoTap} className="group" activeOpacity={0.8}>
              <View className="bg-white rounded-xl px-5 py-3">
                <Text className="text-5xl font-black text-purple-600">Zorgo</Text>
              </View>
            </TouchableOpacity>
            <View className="flex-1 max-w-xl mx-6">
              <View className="relative">
                <Ionicons
                  name="search"
                  size={18}
                  color="#A855F7"
                  style={{ 
                    position: 'absolute',
                    left: 12,
                    top: 13,
                    zIndex: 10 
                  }}
                />
                <TextInput
                  className="bg-white/95 text-gray-900 border-2 rounded-2xl pl-10 pr-4 text-base font-medium shadow-lg outline-none"
                  placeholder="Search menu items..."
                  placeholderTextColor="#9CA3AF"
                  value={searchTerm}
                  onChangeText={setSearchTerm}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  style={{
                    height: 44,
                    paddingVertical: 12,
                    borderColor: (searchTerm || isSearchFocused) ? '#9333EA' : '#D1D5DB',
                    shadowColor: '#A855F7',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 4,
                  }}
                />
              </View>
            </View>
          </LinearGradient>

          <View className="flex-1 flex-row">
            {/* Categories Sidebar */}
            <LinearGradient
              colors={['#F3E8FF', '#FFFFFF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              className="w-48 border-r border-purple-100"
            >
              <View className="flex-1 flex flex-col">
                <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                  <View className="p-5 space-y-2">
                    {categoriesWithRecs.map((category) => (
                      <TouchableOpacity
                        key={category.categoryId}
                        className={`w-full p-4 rounded-xl relative overflow-hidden ${
                          activeCategoryName === category.name
                            ? "shadow-lg transform scale-105"
                            : "hover:transform hover:scale-102"
                        }`}
                        onPress={() => {
                          scrollToCategory(category.name);
                          setActiveCategoryName(category.name);
                        }}
                        activeOpacity={0.8}
                        style={{
                          shadowColor: activeCategoryName === category.name ? '#A855F7' : '#000',
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: activeCategoryName === category.name ? 0.3 : 0,
                          shadowRadius: 8,
                          elevation: activeCategoryName === category.name ? 8 : 0,
                        }}
                      >
                        {activeCategoryName === category.name ? (
                          <LinearGradient
                            colors={['#A855F7', '#9333EA']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            className="absolute inset-0 rounded-xl"
                          />
                        ) : null}
                        
                        <View className="flex-row items-center justify-between">
                          <Text className={`text-lg font-bold leading-tight flex-1 pr-3 ${
                            activeCategoryName === category.name ? 'text-white' : 'text-gray-700'
                          }`}>
                            {category.name}
                          </Text>
                          
                          {activeCategoryName === category.name && (
                            <View className="ml-2">
                              <View className="w-2 h-2 bg-white rounded-full animate-pulse" />
                            </View>
                          )}
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                {/* Account Section */}
                <View className="p-5 border-t border-purple-100">
                  <View className="flex-row items-center mb-3">
                    <View className="w-10 h-10 rounded-full bg-purple-100 items-center justify-center">
                      <Ionicons name="person" size={20} color="#9333EA" />
                    </View>
                    <View className="ml-3 flex-1">
                      <Text className="text-sm text-gray-500">Welcome</Text>
                      <Text className="text-base font-bold text-gray-800" numberOfLines={1}>
                        {(order.customer?.firstName && order.customer?.lastName)
                          ? `${order.customer.firstName} ${order.customer.lastName}`
                          : (order.customer?.firstName || order.customer?.lastName || 'Guest')}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      clearCustomer();
                      clearCart();
                      router.push("/pages/phoneLookup");
                    }}
                    className="flex-row items-center justify-center bg-red-50 rounded-xl p-3"
                    activeOpacity={0.8}
                  >
                    <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                    <Text className="ml-2 text-red-600 font-medium">Sign Out</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </LinearGradient>

            {/* Menu Items */}
            <View className="flex-1 flex-col">
              <ScrollView
                ref={menuScrollRef}
                className="flex-1 p-8"
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
              >
                {restaurantDataStatus === "succeeded" &&
                  allCategories.length === 0 && (
                    <View className="text-center py-16 items-center">
                      <View className="w-24 h-24 bg-purple-100 rounded-full items-center justify-center mb-4">
                        <Ionicons name="search" size={48} color="#A855F7" />
                      </View>
                      <Text className="text-xl text-gray-500">No categories found.</Text>
                    </View>
                  )}
                {categoriesWithRecs.map(renderCategorySection)}
              </ScrollView>

              {/* Cart Footer */}
              <LinearGradient
                colors={['#FFFFFF', '#F9F7FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                className="border-t border-purple-100 p-6"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <View className="space-y-1">
                      <View className="flex-row justify-between items-center">
                        <Text className="text-lg font-semibold text-gray-900">Subtotal</Text>
                        <Text className="text-lg font-bold text-gray-900">{formatCurrency(totalCartPrice)}</Text>
                      </View>
                      <View className="flex-row justify-between items-center">
                        <Text className="text-sm text-gray-600">Tax</Text>
                        <Text className="text-sm text-gray-600">{formatCurrency(tax)}</Text>
                      </View>
                      <View className="border-t border-gray-200 pt-2 mt-2">
                        <View className="flex-row justify-between items-center">
                          <Text className="text-xl font-bold text-purple-700">Total</Text>
                          <Text className="text-xl font-bold text-purple-700">{formatCurrency(finalTotal)}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                  <View className="ml-8 items-center">
                    {totalCartItems > 0 && (
                      <View className="mb-3 flex-row items-center space-x-2">
                        <Ionicons name="cart" size={16} color="#6B7280" />
                        <Text className="text-lg font-bold text-gray-700">
                          {totalCartItems} {totalCartItems === 1 ? "item" : "items"}
                        </Text>
                      </View>
                    )}
                    {totalCartItems > 0 ? (
                      <LinearGradient
                        colors={['#10B981', '#059669']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        className="px-8 py-4 rounded-2xl shadow-lg"
                        style={{
                          shadowColor: '#10B981',
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: 0.3,
                          shadowRadius: 8,
                          elevation: 8,
                        }}
                      >
                        <TouchableOpacity
                          onPress={() => router.push("/pages/checkout")}
                          activeOpacity={0.8}
                        >
                                                        <Text className="text-white text-lg font-semibold text-center">View Cart</Text>
                        </TouchableOpacity>
                      </LinearGradient>
                    ) : (
                      <View className="px-8 py-4 rounded-2xl bg-gray-200">
                                                    <Text className="text-gray-500 text-lg font-semibold">View Cart</Text>
                      </View>
                    )}
                  </View>
                </View>
              </LinearGradient>
            </View>
          </View>
        </View>

        {/* Modals */}
        <ItemModal
          visible={itemModalVisible}
          onClose={handleCloseModal}
          menuItem={selectedItem}
          mode="add"
        />

        <PhoneNumberModal
          visible={phoneModalVisible}
          onClose={() => setPhoneModalVisible(false)}
          onSubmit={handlePhoneSubmit}
          isLoading={isLoadingUser}
        />
      </LinearGradient>
    </SafeAreaView>
  );
}
