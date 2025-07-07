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
  Alert,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import { router, useRouter } from "expo-router";
import {
  getRecommendations,
  getItemDetails,
  lookupUserByPhone,
  initializeUser,
  getRecommendedItems,
} from "../services/mlApiService";

// Redux Imports
import { useAppDispatch, useAppSelector } from "../redux/store";
import {
  fetchMenuItems,
  fetchCategories,
  fetchComponents,
} from "../redux/slices/restaurantSlice";
import {
  startItemCustomization,
  clearItemCustomization,
  selectCartTotalItems,
  selectCartTotalPrice,
  setCustomerInfo,
} from "../redux/slices/salesSlice";

// Interface Imports
import type { MenuItemData, CategoryData } from "../interfaces";

// Add this import for PhoneNumberModal
import PhoneNumberModal from "../components/PhoneNumberModal";

// --- NEW: Import the voice assistant hook ---
import { useVoiceAssistant } from "../../hooks/useVoiceAssistant";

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

  // 👉 NEW: Recommendation state
  const [recommendations, setRecommendations] = useState<MenuItemData[]>([]);
  const [isFetchingRecs, setIsFetchingRecs] = useState<boolean>(false);

  // 👉 NEW: Voice assistant hook in debug mode
  const {
    status,
    error,
    startListening,
    stopListening,
    transcribedText,
    speakText,
    isSpeaking,
    stopSpeaking,
    userStoppedRecording,
    setUserStoppedRecording,
  } = useVoiceAssistant(true);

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

  // 👉 NEW: build categories list that includes Zorgo Recommendations first
  const categoriesWithRecs = React.useMemo(() => {
    // If no categories loaded but we have menu items, create a fallback "All Items" category
    if (allCategories.length === 0 && allMenuItems.length > 0) {
      console.log('⚠️ No categories loaded, showing all items in fallback category');
      const fallbackCategories = [{ category_id: 0, name: "All Items" } as CategoryData];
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

  // Fetch initial data from Supabase via Redux thunks
  useEffect(() => {
    if (franchiseId) {
      dispatch(fetchMenuItems(franchiseId));
      dispatch(fetchCategories(franchiseId));
      dispatch(fetchComponents(franchiseId));
    }
  }, [dispatch, franchiseId]);

  // Debug logging for menu items and categories
  useEffect(() => {
    console.log('🔍 Component state check - allMenuItems.length:', allMenuItems.length);
    if (allMenuItems.length > 0) {
      console.log('🍽️ All menu items loaded in component:', allMenuItems.length);
      console.log('   Menu items with category IDs:', allMenuItems.map(item => `${item.name} (cat_id: ${item.category_id})`));
      console.log('   Sample item structure:', {
        base_item_id: allMenuItems[0]?.base_item_id,
        name: allMenuItems[0]?.name,
        category_id: allMenuItems[0]?.category_id,
        variants_count: allMenuItems[0]?.variants?.length
      });
    } else {
      console.log('⚠️ No menu items in component state yet');
    }
  }, [allMenuItems]);

  useEffect(() => {
    if (allCategories.length > 0) {
      console.log('📂 All categories loaded:', allCategories.length);
      console.log('   Categories:', allCategories.map(cat => `${cat.name} (ID: ${cat.category_id})`));
    }
  }, [allCategories]);

  // --- Item Customization Modal Handlers ---
  const openItemModal = React.useCallback(
    (item: MenuItemData) => {
      dispatch(startItemCustomization({ menuItem: item, mode: "add" }));
    },
    [dispatch]
  );

  const closeItemModal = React.useCallback(() => {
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


  // Add state for phone modal
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [isLoadingUser, setIsLoadingUser] = useState(false);

  // Remove modal state - using native alert instead

  // Add animation ref for color pulse
  const colorAnim = useRef(new Animated.Value(0)).current;

  // Show native alert when user manually stops recording
  useEffect(() => {
    if (userStoppedRecording && transcribedText.trim()) {
      // Immediately reset flag to prevent multiple triggers
      setUserStoppedRecording(false);

      Alert.alert(
        "Speech Recognition Result",
        transcribedText || "No text transcribed.",
        [
          {
            text: "Read Aloud",
            onPress: () => speakText(transcribedText),
            style: "default",
          },
          {
            text: "Close",
            style: "cancel",
          },
        ]
      );
    }
  }, [
    userStoppedRecording,
    transcribedText,
    speakText,
    setUserStoppedRecording,
  ]);

  // Color pulse animation for recording state
  useEffect(() => {
    if (status === "listening") {
      // Start smooth color pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(colorAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: false, // Color animations can't use native driver
          }),
          Animated.timing(colorAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: false,
          }),
        ])
      ).start();
    } else {
      // Stop animation and reset
      colorAnim.stopAnimation();
      Animated.timing(colorAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [status, colorAnim]);

  // Add function to handle phone number submission
  const handlePhoneSubmit = async (phoneNumber: string) => {
    setIsLoadingUser(true);
    try {
      // Use our new initialization API
      const userObj = await initializeUser(phoneNumber);
      
      if (userObj) {
        // Update customer in Redux
        dispatch(
          setCustomerInfo({
            phone_number: phoneNumber,
            first_name: "",
            last_name: "",
            ml_user_id: userObj.user_id,
          })
        );

        // Navigate to swipe screen with phone number and franchise ID
        if (franchiseId) {
          router.push({
            pathname: "/main/swipe",
            params: { 
              phoneNumber: phoneNumber,
              franchiseId: franchiseId.toString(),
            },
          });
        } else {
          Alert.alert("Error", "Franchise ID not available. Please try again.");
        }
      }
    } catch (error) {
      console.error("Error looking up user:", error);
      Alert.alert(
        "Error",
        "Could not retrieve user information. Please try again."
      );
    } finally {
      setIsLoadingUser(false);
      setPhoneModalVisible(false);
    }
  };

  // Function to fetch recommendations using our new API
  const fetchRecommendations = React.useCallback(async () => {
    const customerPhone = workingOrder.customer.phone_number;
    if (!customerPhone || !franchiseId) {
      console.warn("No customer phone number or franchise ID; cannot fetch recommendations");
      return;
    }

    setIsFetchingRecs(true);
    try {
      // Ensure franchiseId is a number before sending
      const numericFranchiseId = typeof franchiseId === 'string' 
        ? parseInt(franchiseId, 10) 
        : franchiseId;

      if (isNaN(numericFranchiseId)) {
        console.error("Invalid Franchise ID, cannot fetch recommendations:", franchiseId);
        setIsFetchingRecs(false);
        return;
      }

      const recommendedItems = await getRecommendedItems(
        customerPhone, 
        numericFranchiseId, 
        10
      );

      // Convert recommended items to MenuItemData format
      const menuItems: MenuItemData[] = recommendedItems.map(item => ({
        base_item_id: item.item_id,
        franchise_id: franchiseId, // franchiseId is now guaranteed to be non-null
        name: item.name,
        category_id: -1, // Special category for recommendations
        status_id: 1,
        variants: [{
          item_id: item.item_id,
          base_item_id: item.item_id,
          name: item.name,
          price: item.price,
          status_id: 1,
          image: item.image_url ? [item.image_url] : []
        }],
        rules: []
      }));

      setRecommendations(menuItems);
      console.log(`✅ Loaded ${menuItems.length} recommendations for ${customerPhone}`);
    } catch (e) {
      console.error("Failed to fetch recommendations", e);
    } finally {
      setIsFetchingRecs(false);
    }
  }, [workingOrder.customer.phone_number, franchiseId]);

  // Auto-fetch recommendations when user has phone number and returns to screen
  React.useEffect(() => {
    if (workingOrder.customer.phone_number) {
      console.log('🔄 Customer found with phone number, fetching recommendations...');
      fetchRecommendations();
    } else {
      console.log('ℹ️ No customer phone number found, recommendations not fetched');
    }
  }, [workingOrder.customer.phone_number, fetchRecommendations]);

  // Debug effect to monitor recommendation state
  React.useEffect(() => {
    console.log('📊 Recommendations state updated:', {
      count: recommendations.length,
      isFetching: isFetchingRecs,
      customerPhone: workingOrder.customer.phone_number,
      customerMLId: workingOrder.customer.ml_user_id
    });
  }, [recommendations, isFetchingRecs, workingOrder.customer]);

  // --- NEW: Voice Control Button UI (Condensed) ---
  const VoiceControlButton = () => {
    let iconName: React.ComponentProps<typeof MaterialCommunityIcons>["name"] =
      "microphone";
    let onPress = startListening;
    let bgColor = "bg-purple-600";
  // --- NEW: Debug Voice Control Buttons ---
  const DebugVoiceButtons = () => {
    let recordIconName: React.ComponentProps<
      typeof MaterialCommunityIcons
    >["name"] = "microphone";
    let recordText = "Start Recording";
    let recordOnPress = startListening;

    if (status === "listening") {
      recordIconName = "stop";
      recordText = "Stop Recording";
      recordOnPress = stopListening;
    } else if (status === "processing") {
      recordIconName = "brain";
      recordText = "Processing...";
      recordOnPress = async () => {};
    }

    const handleRecordPress = () => {
      // Call the function without await for immediate UI response
      recordOnPress();
    };

    // Text-to-speech button logic
    const handleSpeakPress = () => {
      if (isSpeaking) {
        stopSpeaking();
      } else {
        // Don't await for immediate UI response
        speakText(transcribedText);
      }
    };

    // Interpolate background color for smooth pulse
    const animatedBackgroundColor = colorAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ["#9333ea", "#a855f7"], // purple-600 to purple-500
    });

    return (
      <View className="flex-row gap-3">
        <Animated.View
          style={{
            backgroundColor:
              status === "listening" ? animatedBackgroundColor : "#9333ea",
            borderRadius: 25,
            paddingHorizontal: 24,
            paddingVertical: 12,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 3.84,
            elevation: 5,
          }}
        >
          <TouchableOpacity
            onPress={handleRecordPress}
            disabled={status === "processing"}
            className="flex-row items-center justify-center"
            style={{ backgroundColor: "transparent" }}
          >
            <MaterialCommunityIcons
              name={recordIconName}
              size={24}
              color="white"
            />
            <Text className="text-white text-lg font-bold ml-3">
              {recordText}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <TouchableOpacity
          onPress={handleSpeakPress}
          disabled={!transcribedText.trim()}
          className={`${!transcribedText.trim() ? "bg-gray-400" : isSpeaking ? "bg-red-600" : "bg-purple-600"} px-6 py-3 rounded-full flex-row items-center justify-center shadow-lg`}
        >
          <MaterialCommunityIcons
            name={isSpeaking ? "stop" : "volume-high"}
            size={24}
            color="white"
          />
          <Text className="text-white text-lg font-bold ml-3">
            {isSpeaking ? "Stop Reading" : "Read Text"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  // --- UI Rendering Functions ---
  const renderMenuItem = ({ item }: { item: MenuItemData }) => {
    // Get the primary variant (first one) for display
    const primaryVariant = item.variants[0];
    const displayPrice = primaryVariant?.price || 0;
    const displayImage =
      primaryVariant?.image && primaryVariant.image.length > 0
        ? primaryVariant.image[0]
        : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.name)}`;

    // Special styling for recommendation items
    const isRecommendation = item.category_id === -1;

    return (
      <TouchableOpacity
        className={`bg-white rounded-xl mb-4 mx-1 border border-gray-200 active:opacity-80 w-[46%] ${
          isRecommendation ? 'border-purple-300 shadow-lg' : ''
        }`}
        onPress={() => openItemModal(item)}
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
    const categoryItems =
      category.category_id === -1
        ? recommendations
        : category.category_id === 0 // Fallback "All Items" category
        ? filteredMenuItems
        : filteredMenuItems.filter(
            (item) => item.category_id === category.category_id
          );
    
    console.log(`📂 Rendering category "${category.name}" (ID: ${category.category_id}): ${categoryItems.length} items`);
    if (category.category_id === 0) {
      console.log('   📋 Fallback category - showing all items:', categoryItems.map(item => item.name));
    }
    if (categoryItems.length > 0) {
      console.log('   📋 Items in this category:', categoryItems.map(item => `${item.name} (cat_id: ${item.category_id})`));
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

  // --- FUTURE: Voice Order API Integration ---
  // Uncomment and modify this function when ready to integrate voice ordering
  /*
  const processVoiceOrder = async (transcribedText: string) => {
    try {
      const response = await fetch('YOUR_API_ENDPOINT', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: transcribedText,
          franchiseId: franchiseId,
        }),
      });

      const data = await response.json();
      
      // Expected response structure:
      // {
      //   "items": [item_id1, item_id2, ...],
      //   "confirmation": "I've added a large pepperoni pizza and a Coke to your order."
      // }
      
      if (data.confirmation) {
        speakText(data.confirmation);
        // Show success animation here
      }
      
      if (data.items && data.items.length > 0) {
        // Process items and add to cart
        // const itemDetails = await getItemDetails(data.items);
        // Add items to cart via Redux
      }
    } catch (error) {
      console.error('Voice order processing failed:', error);
      speakText('Sorry, I had trouble processing your order. Please try again.');
    }
  };
  */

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

            {/* --- NEW: Voice Control Button --- */}
            <VoiceControlButton />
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
                    if (totalCartItems > 0) {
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
          onClose={closeItemModal}
        />

        {/* Phone Number Modal */}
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
