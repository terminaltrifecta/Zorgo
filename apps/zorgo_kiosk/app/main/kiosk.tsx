"use client"

import React, { useEffect, useRef, useState } from "react"
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  FlatList,
  SafeAreaView,
  StatusBar,
  // Alert, // Added for potential debugging of taps
} from "react-native"
import { LinearGradient } from "expo-linear-gradient"
import { Ionicons } from "@expo/vector-icons"
import { router, useRouter } from "expo-router"

// Redux Imports
import { useAppDispatch, useAppSelector } from "../redux/store"
import {
  fetchMenuItems,
  fetchCategories,
  fetchModifications as fetchAllModifications,
} from "../redux/slices/restaurantSlice"
import {
  startItemCustomization,
  clearItemCustomization,
  incrementCustomizationQuantity,
  decrementCustomizationQuantity,
  setCustomizationComments,
  toggleCustomizationMod,
  saveItemCustomization,
  selectWorkingOrderTotalItems,
  selectWorkingOrderTotalPrice,
  selectCustomizationTotal,
} from "../redux/slices/salesSlice"
import { setCustomerPhone } from "../redux/slices/orderSlice"
import { formatPhoneNumber, unformatPhoneNumber } from "../utils/formatUtils"

// Interface Imports
import type { MenuItemData, CategoryData, Modification } from "../interfaces"

// ML Integration Imports
import { lookupUserByPhone, createUser, type User } from "../services/mlApiService"
import TinderSwipe from "../components/TinderSwipe"

export default function ZorgoKiosk() {
  const dispatch = useAppDispatch();
  const router = useRouter(); // Added for navigation

  // Refs for tap gesture
  const tapCount = useRef(0);
  const lastTapTime = useRef(0);

  // Local UI state (searchTerm, activeCategory for sidebar, categoryPositions for scroll)
  const [activeCategoryName, setActiveCategoryName] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const menuScrollRef = useRef<ScrollView>(null);
  const categoryPositions = useRef<{ [key: string]: number }>({});
  const categoryLinkLayouts = useRef<{ [key: string]: { y: number; height: number } }>({});

  const customerPhone = useAppSelector((state) => state.orders.customerPhone);
  const [phoneInput, setPhoneInput] = useState(customerPhone || "");
  // Phone modal should only show when customer explicitly requests recommendations
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  
  // New state for Tinder swipe flow
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showTinderSwipe, setShowTinderSwipe] = useState(false);
  const [loadingUser, setLoadingUser] = useState(false);
  
  // Track if user has completed the initial phone/swipe flow
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(true); // Start with true so kiosk is accessible
  
  // ML Recommendations state
  const [mlRecommendations, setMlRecommendations] = useState<MenuItemData[]>([]);
  const [showMlRecommendations, setShowMlRecommendations] = useState(false);

  // Fetch initial data from Supabase via Redux thunks
  useEffect(() => {
    dispatch(fetchMenuItems());
    dispatch(fetchCategories());
    dispatch(fetchAllModifications());
  }, [dispatch]);

  // Get data from Redux store
  const { 
    MenuItems: allMenuItems, 
    Categories: allCategories, 
    Modifications: allModificationsFromState,
    status: restaurantDataStatus, 
    error: restaurantDataError 
  } = useAppSelector((state) => state.restaurant);
  
  // Create combined categories list with ML recommendations
  const combinedCategories = React.useMemo(() => {
    const categories = [...allCategories];
    
    // Add ML recommendations category at the top if available
    if (showMlRecommendations && mlRecommendations.length > 0) {
      categories.unshift({
        category_id: -1,
        name: 'Zorgo-Powered Recommendations'
      });
    }
    
    return categories;
  }, [allCategories, showMlRecommendations, mlRecommendations]);
  
  const { workingOrder, itemCustomization } = useAppSelector((state) => state.sales);
  const cartItems = workingOrder.items;

  // Selectors for derived data
  const totalCartItems = useAppSelector(selectWorkingOrderTotalItems);
  const totalCartPrice = useAppSelector(selectWorkingOrderTotalPrice);
  const currentCustomizationTotal = useAppSelector(selectCustomizationTotal);

  // Filter menu items based on search term
  const filteredMenuItems = React.useMemo(() => 
    allMenuItems.filter((item) => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    ), [allMenuItems, searchTerm]);

  // --- Item Customization Modal Handlers ---
  const openItemModal = (item: MenuItemData) => {
    dispatch(startItemCustomization({ menuItem: item, mode: "add" }));
  };

  const closeModal = () => {
    dispatch(clearItemCustomization());
  };

  const handleSaveItemCustomization = () => {
    if (itemCustomization) {
      dispatch(saveItemCustomization({ allModifications: allModificationsFromState }));
    }
  };

  const handleToggleModification = (modId: number) => {
    dispatch(toggleCustomizationMod(modId));
  };

  // --- Scroll and Category Navigation ---
  const scrollToCategory = (categoryName: string) => {
    const position = categoryPositions.current[categoryName];
    if (position !== undefined && menuScrollRef.current) {
      menuScrollRef.current.scrollTo({ y: position, animated: true });
    }
  };

  const handleLogoTap = () => {
    const now = Date.now();
    if (now - lastTapTime.current < 700) { // 700ms interval for rapid taps
      tapCount.current += 1;
    } else {
      tapCount.current = 1; // Reset if tap is too slow
    }
    lastTapTime.current = now;

    if (tapCount.current >= 10) {
      tapCount.current = 0; // Reset count
      // Alert.alert("Settings Access", "Navigating to settings page."); // For debugging
      router.push('/main/settings'); // Navigate to settings page in main folder
    }
  };

  const handlePhoneNumberPress = (num: string) => {
    const newInput = phoneInput + num;
    if (newInput.length <= 10) {
      setPhoneInput(newInput);
      dispatch(setCustomerPhone(newInput));
    }
  };

  const handlePhoneNumberDelete = () => {
    const newInput = phoneInput.slice(0, -1);
    setPhoneInput(newInput);
    dispatch(setCustomerPhone(newInput));
  };

  const handlePhoneNumberClear = () => {
    setPhoneInput("");
    dispatch(setCustomerPhone(""));
  };

  // New function to handle phone number submission
  const handlePhoneSubmit = async () => {
    if (phoneInput.length !== 10) return;
    
    setLoadingUser(true);
    
    try {
      // Look up user by phone number
      let user = await lookupUserByPhone(phoneInput);
      
      if (!user) {
        // Create new user if not found
        console.log('New user detected, creating account...');
        user = await createUser(phoneInput);
      } else {
        console.log('Existing user found:', user.first_name || user.phone_number);
      }
      
      setCurrentUser(user);
      setShowPhoneModal(false);
      setShowTinderSwipe(true); // Show Tinder swipe interface
      
    } catch (error) {
      console.error('Error handling phone submission:', error);
      // Fallback: continue without ML recommendations
      setShowPhoneModal(false);
    } finally {
      setLoadingUser(false);
    }
  };

  const handleSwipeComplete = async () => {
    setShowTinderSwipe(false);
    
    // Fetch ML recommendations for this user
    if (currentUser) {
      try {
        console.log('🎯 Fetching ML recommendations for user:', currentUser.customer_id);
        
        const response = await fetch(`http://localhost:8000/api/v1/ml/recommendations/${currentUser.customer_id.toString()}?top_k=8`);
        const data = await response.json();
        
        if (data.success && data.recommendations) {
          // Transform ML recommendations to MenuItemData format
          const mlItems: MenuItemData[] = data.recommendations.map((rec: any) => ({
            item_id: rec.item_id,
            name: rec.name,
            price: 12.99, // Default price - could be fetched from database
            ingredients: rec.ingredients,
            franchise_id: 1,
            item_status_id: 1,
            category_id: -1, // Special category ID for ML recommendations
            image: [`https://via.placeholder.com/300x200/A855F7/FFFFFF?text=${encodeURIComponent(rec.name)}`],
            confidence: rec.confidence,
            similarity_score: rec.similarity_score
          }));
          
          setMlRecommendations(mlItems);
          setShowMlRecommendations(true);
          console.log(`✅ Loaded ${mlItems.length} ML recommendations`);
          
          // Auto-scroll to the ML recommendations category
          setTimeout(() => {
            scrollToCategory('Zorgo-Powered Recommendations');
          }, 500);
        }
      } catch (error) {
        console.error('❌ Error fetching ML recommendations:', error);
      }
    }
  };

  const handleSwipeSkip = () => {
    setShowTinderSwipe(false);
    // User skipped swipe session, continue to regular menu
  };

  // --- UI Rendering Functions ---
  const renderMenuItem = ({ item }: { item: MenuItemData }) => (
    <TouchableOpacity
      className="bg-white rounded-xl mb-4 mx-1 shadow-lg active:scale-95 w-[46%]"
      onPress={() => openItemModal(item)}
      activeOpacity={0.8}
    >
      <View className="aspect-video rounded-t-xl overflow-hidden">
        <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
          <Image 
            source={{ uri: item.image && item.image.length > 0 ? item.image[0] : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.name)}` }}
            className="w-full h-full opacity-80" 
            resizeMode="stretch" 
          />
        </LinearGradient>
      </View>
      <View className="p-2 h-[60px] flex flex-col justify-between">
        <Text className="text-sm font-semibold text-gray-800 flex-shrink mr-2" numberOfLines={2} ellipsizeMode="tail">{item.name}</Text>
        <Text className="text-base font-bold text-purple-600 mt-1 self-end">${item.price.toFixed(2)}</Text>
      </View>
    </TouchableOpacity>
  );

  // Special renderer for ML recommendation items
  const renderMlRecommendationItem = ({ item }: { item: MenuItemData & { confidence?: number, similarity_score?: number } }) => (
    <TouchableOpacity
      className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl mb-4 mx-1 shadow-lg active:scale-95 w-[46%] border-2 border-purple-200"
      onPress={() => openItemModal(item)}
      activeOpacity={0.8}
    >
      <View className="aspect-video rounded-t-xl overflow-hidden relative">
        <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
          <Image 
            source={{ uri: item.image && item.image.length > 0 ? item.image[0] : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(item.name)}` }}
            className="w-full h-full opacity-80" 
            resizeMode="stretch" 
          />
        </LinearGradient>
        
        {/* AI Badge */}
        <View className="absolute top-2 right-2">
          <View className="bg-white/90 px-2 py-1 rounded-full flex-row items-center">
            <Ionicons name="bulb" size={12} color="#9333EA" />
            <Text className="text-purple-700 font-bold ml-1 text-xs">AI</Text>
          </View>
        </View>
        
        {/* Confidence Badge */}
        {item.confidence && (
          <View className="absolute top-2 left-2">
            <View className="bg-green-500/90 px-2 py-1 rounded-full">
              <Text className="text-white font-bold text-xs">
                {Math.round(item.confidence)}% Match
              </Text>
            </View>
          </View>
        )}
      </View>
      
      <View className="p-2 h-[60px] flex flex-col justify-between">
        <Text className="text-sm font-semibold text-gray-800 flex-shrink mr-2" numberOfLines={2} ellipsizeMode="tail">{item.name}</Text>
        <Text className="text-base font-bold text-purple-600 mt-1 self-end">${item.price.toFixed(2)}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderCategorySection = (category: CategoryData) => {
    // Handle special ML recommendations category
    if (category.category_id === -1 && category.name === 'Zorgo-Powered Recommendations') {
      return (
        <View
          key={category.category_id}
          onLayout={(event) => {
            categoryPositions.current[category.name] = event.nativeEvent.layout.y;
          }}
          className="mb-8"
        >
          {/* Special header for ML recommendations */}
          <View className="mb-4">
            <View className="flex-row items-center mb-2">
              <LinearGradient 
                colors={["#A855F7", "#9333EA"]} 
                className="w-8 h-8 rounded-full items-center justify-center mr-3"
              >
                <Ionicons name="bulb" size={20} color="white" />
              </LinearGradient>
              <Text className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600">
                {category.name}
              </Text>
            </View>
            <Text className="text-gray-600 text-sm ml-11">
              Personalized picks based on your taste profile ✨
            </Text>
          </View>
          
          <FlatList
            data={mlRecommendations}
            renderItem={renderMlRecommendationItem}
            keyExtractor={(item) => `ml-${item.item_id!.toString()}`}
            numColumns={2}
            scrollEnabled={false}
            columnWrapperStyle={{ justifyContent: 'space-between' }}
          />
        </View>
      );
    }

    // Handle regular categories
    const categoryItems = filteredMenuItems.filter((item) => item.category_id === category.category_id);
    if (categoryItems.length === 0 && searchTerm.length > 0) return null;
    if (categoryItems.length === 0 && searchTerm.length === 0 && restaurantDataStatus === 'succeeded' && allMenuItems.length > 0) return null;

    return (
      <View
        key={category.category_id}
        onLayout={(event) => {
          categoryPositions.current[category.name] = event.nativeEvent.layout.y;
        }}
        className="mb-8"
      >
        <Text className="text-2xl font-bold text-gray-800 mb-4">{category.name}</Text>
        {categoryItems.length > 0 ? (
            <FlatList
                data={categoryItems}
                renderItem={renderMenuItem}
                keyExtractor={(item) => item.item_id!.toString()}
                numColumns={2}
                scrollEnabled={false}
                columnWrapperStyle={{ justifyContent: 'space-between' }}
            />
        ) : (
            searchTerm.length === 0 && <Text className="text-gray-500 p-4">No items in this category currently.</Text>
        )}
      </View>
    );
  };
  
  // UI for loading and error states
  if (restaurantDataStatus === 'loading' && allMenuItems.length === 0) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center">
        <Text className="text-xl text-purple-600">Loading deliciousness...</Text>
      </SafeAreaView>
    );
  }

  if (restaurantDataStatus === 'failed' && allMenuItems.length === 0) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center p-4">
        <Text className="text-xl text-red-600 text-center">Could not load menu data.</Text>
        <Text className="text-center mb-4">{restaurantDataError}</Text>
        <TouchableOpacity 
            onPress={() => { 
                dispatch(fetchMenuItems()); 
                dispatch(fetchCategories()); 
                dispatch(fetchAllModifications()); 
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
      
      {/* Show Tinder Swipe if user is set and swipe is active */}
      {showTinderSwipe && currentUser && (
        <TinderSwipe
          user={currentUser}
          onSwipeComplete={handleSwipeComplete}
          onSkip={handleSwipeSkip}
        />
      )}
      
      {/* Show regular kiosk interface when not swiping */}
      {!showTinderSwipe && hasCompletedOnboarding && (
        <LinearGradient colors={["#F3E8FF", "#E9D5FF"]} className="flex-1">
          <View className="flex-1 bg-white overflow-hidden shadow-2xl">
            {/* Phone Number Modal */}
            <Modal
              visible={showPhoneModal}
              transparent={true}
              animationType="none"
            >
              <View className="flex-1 bg-black/50 justify-center items-center">
                <View className="w-[90%] max-w-md bg-white rounded-2xl shadow-2xl p-6">
                  <Text className="text-2xl font-bold text-gray-800 mb-2 text-center">
                    {currentUser ? `Welcome back, ${currentUser.first_name}!` : 'Enter Your Phone Number'}
                  </Text>
                  <Text className="text-gray-600 mb-6 text-center">
                    {currentUser ? 'Ready to find your next favorite dish?' : 'Please enter your phone number to get personalized recommendations'}
                  </Text>
                  
                  {/* Phone Number Display */}
                  <View className="bg-gray-50 rounded-xl p-4 mb-6">
                    <Text className="text-3xl font-bold text-gray-800 text-center">
                      {phoneInput ? formatPhoneNumber(phoneInput) : "(   )    -    "}
                    </Text>
                  </View>

                  {/* Show loading state when processing phone */}
                  {loadingUser && (
                    <View className="mb-6">
                      <Text className="text-center text-purple-600 font-semibold mb-2">
                        {currentUser ? 'Loading your preferences...' : 'Looking up your account...'}
                      </Text>
                      <View className="w-full bg-gray-200 rounded-full h-2">
                        <View className="bg-purple-600 h-2 rounded-full animate-pulse w-1/2" />
                      </View>
                    </View>
                  )}

                  {!loadingUser && (
                    <>
                      {/* Number Pad */}
                      <View className="grid grid-cols-3 gap-4 mb-6">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                          <TouchableOpacity
                            key={num}
                            className="bg-gray-50 rounded-xl p-4 items-center justify-center active:bg-gray-100"
                            onPress={() => handlePhoneNumberPress(num.toString())}
                          >
                            <Text className="text-2xl font-bold text-gray-800">{num}</Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          className="bg-gray-50 rounded-xl p-4 items-center justify-center active:bg-gray-100"
                          onPress={handlePhoneNumberClear}
                        >
                          <Text className="text-2xl font-bold text-gray-800">C</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          className="bg-gray-50 rounded-xl p-4 items-center justify-center active:bg-gray-100"
                          onPress={() => handlePhoneNumberPress("0")}
                        >
                          <Text className="text-2xl font-bold text-gray-800">0</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          className="bg-gray-50 rounded-xl p-4 items-center justify-center active:bg-gray-100"
                          onPress={handlePhoneNumberDelete}
                        >
                          <Ionicons name="backspace-outline" size={24} color="#1F2937" />
                        </TouchableOpacity>
                      </View>

                      {/* Continue Button */}
                      <TouchableOpacity
                        className={`rounded-xl py-4 items-center mb-3 ${
                          phoneInput.length === 10
                            ? "bg-purple-600 active:bg-purple-700"
                            : "bg-gray-300"
                        }`}
                        disabled={phoneInput.length !== 10}
                        onPress={handlePhoneSubmit}
                      >
                        <Text className="text-xl font-semibold text-white">
                          {currentUser ? 'Continue' : 'Get My Recommendations'}
                        </Text>
                      </TouchableOpacity>
                      
                      {/* Skip Button */}
                      <TouchableOpacity
                        className="rounded-xl py-3 items-center border border-gray-300"
                        onPress={() => {
                          setShowPhoneModal(false);
                        }}
                      >
                        <Text className="text-lg text-gray-600">
                          Skip Recommendations
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            </Modal>

            {/* Header */}
            <View className="bg-black p-6 flex-row items-center justify-between">
              <TouchableOpacity onPress={handleLogoTap}>
                <Text className="text-4xl font-bold text-white">Zorgo</Text>
              </TouchableOpacity>
              
              {/* Show user info if available */}
              {currentUser && (
                <View className="flex-1 max-w-xs mx-4">
                  <Text className="text-white text-lg font-semibold">
                    Welcome back, {currentUser.first_name}!
                  </Text>
                  <Text className="text-purple-200 text-sm">
                    Personalized recommendations ready
                  </Text>
                </View>
              )}
              
              <View className="flex-1 max-w-lg mx-8">
                <View className="relative">
                  <Ionicons
                    name="search"
                    size={20}
                    color="#9CA3AF"
                    className="absolute left-3 top-3 z-10"
                    style={{ position: "absolute", left: 12, top: 12, zIndex: 1 }}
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
              
              {/* Customer recommendation buttons */}
              <View className="flex-row gap-3">
                {currentUser ? (
                  // Returning customer - show discover button
                  <TouchableOpacity
                    className="bg-purple-600 px-4 py-2 rounded-full active:bg-purple-700"
                    onPress={() => setShowTinderSwipe(true)}
                  >
                    <View className="flex-row items-center">
                      <Ionicons name="heart" size={20} color="white" />
                      <Text className="text-white font-semibold ml-2">Discover More</Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  // New customer - show get recommendations button
                  <TouchableOpacity
                    className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-3 rounded-full active:opacity-80"
                    onPress={() => setShowPhoneModal(true)}
                  >
                    <View className="flex-row items-center">
                      <Ionicons name="sparkles" size={20} color="white" />
                      <Text className="text-white font-bold ml-2">Get My Recommendations</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View className="flex-1 flex-row">
              {/* Categories Sidebar */}
              <View className="w-64 bg-gray-50 border-r-4 border-gray-200 relative">
                <ScrollView className="p-6" showsVerticalScrollIndicator={false}>
                  {combinedCategories.map((category) => (
                    <TouchableOpacity
                      key={category.category_id}
                      className={`w-full p-3 rounded-lg mb-2 transition-all duration-200 ${
                        category.category_id === -1 
                          ? (activeCategoryName === category.name ? "bg-gradient-to-r from-purple-100 to-pink-100" : "bg-gradient-to-r from-purple-50 to-pink-50")
                          : (activeCategoryName === category.name ? "text-purple-600 bg-purple-50" : "text-gray-700")
                      }`}
                      onPress={() => scrollToCategory(category.name)}
                      onLayout={(event) => {
                        const layout = event.nativeEvent.layout;
                        categoryLinkLayouts.current[category.name] = { y: layout.y, height: layout.height };
                      }}
                    >
                      {category.category_id === -1 ? (
                        // Special ML recommendations category
                        <View className="flex-row items-center">
                          <Ionicons 
                            name="bulb" 
                            size={18} 
                            color={activeCategoryName === category.name ? "#9333EA" : "#A855F7"} 
                          />
                          <Text
                            className={`text-lg font-bold ml-2 ${
                              activeCategoryName === category.name ? "text-purple-700" : "text-purple-600"
                            }`}
                          >
                            {category.name}
                          </Text>
                        </View>
                      ) : (
                        // Regular categories
                        <Text
                          className={`text-xl font-bold ${
                            activeCategoryName === category.name ? "text-purple-600" : "text-gray-700"
                          }`}
                        >
                          {category.name}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Dynamic Purple Divider - Position based on actual layout of active category link */}
                <View className="absolute right-0 top-0 w-1 h-full bg-gray-300">
                  {combinedCategories.map((category) => {
                    const isActive = activeCategoryName === category.name;
                    const layout = categoryLinkLayouts.current[category.name];
                    
                    // Get the y position and height from the stored layout if available
                    // The p-6 of the ScrollView needs to be accounted for if layout.y is relative to ScrollView content
                    const topPosition = layout ? layout.y + 24 : 0; // Add ScrollView padding (p-6 -> 24px)
                    const height = layout ? layout.height : 0;

                    if (!isActive || !layout) {
                      // Render a standard thin gray line if not active or layout not yet available
                      return (
                          <View
                              key={`divider-${category.category_id}`}
                              className={`absolute right-0 bg-gray-300 w-1`}
                              style={{
                                  top: topPosition, 
                                  height: height, 
                              }}
                          />
                      );
                    }

                    return (
                      <View
                        key={`divider-${category.category_id}`}
                        className={`absolute right-0 transition-all duration-300 bg-purple-600 w-2`}
                        style={{
                          top: topPosition,
                          height: height,
                        }}
                      />
                    );
                  })}
                </View>
              </View>

              {/* Menu Items */}
              <View className="flex-1">
                <ScrollView
                  ref={menuScrollRef}
                  className="flex-1 p-6"
                  showsVerticalScrollIndicator={false}
                  onScroll={(event) => {
                    const scrollY = event.nativeEvent.contentOffset.y;
                    let newActiveCatName = combinedCategories.length > 0 ? combinedCategories[0].name : "";
                    const scrollOffset = scrollY + 20; 
                    for (const category of combinedCategories) {
                      const position = categoryPositions.current[category.name];
                      if (position !== undefined && position <= scrollOffset) { 
                        newActiveCatName = category.name;
                      }
                    }
                    if (newActiveCatName !== activeCategoryName) {
                      setActiveCategoryName(newActiveCatName);
                    }
                  }}
                  scrollEventThrottle={16}
                >
                  {restaurantDataStatus === 'succeeded' && combinedCategories.length === 0 && (
                      <Text className="text-center text-gray-500 p-8">No categories found.</Text>
                  )}
                  {combinedCategories.map(renderCategorySection)} 
                </ScrollView>

                {/* Cart Footer */}
                <View className="border-t border-gray-200 bg-white p-6 flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-sm text-gray-600 mb-1">
                      {totalCartItems} {totalCartItems === 1 ? "item" : "items"} in cart
                    </Text>
                    <Text className="text-3xl font-bold text-purple-600">${totalCartPrice.toFixed(2)}</Text>
                  </View>
                  <TouchableOpacity
                    className={`px-12 py-4 rounded-xl flex-row items-center min-w-[200px] justify-center ${
                      totalCartItems === 0 ? "bg-gray-300" : "bg-purple-600 active:bg-purple-700"
                    }`}
                    disabled={totalCartItems === 0}
                    onPress={() => {
                      if (workingOrder.items.length > 0) { 
                        router.push("/main/checkout");
                      }
                    }}
                  >
                    <Ionicons name="bag" size={24} color="white" />
                    <Text className="text-white text-xl font-semibold ml-3">Checkout</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </LinearGradient>
      )}

      {/* Item Customization Modal */}
      <Modal 
          visible={!!itemCustomization} 
          animationType="none" 
          transparent={true} 
          onRequestClose={closeModal}
      >
        <View className="flex-1 bg-black/50 justify-center items-center p-4">
          <View className="w-full max-w-2xl max-h-[90%] bg-white rounded-2xl shadow-2xl">
            {itemCustomization && itemCustomization.menuItem && (
              <ScrollView className="p-6" showsVerticalScrollIndicator={false}>
                  <View className="flex-row justify-between items-start mb-6">
                    <View>
                      <Text className="text-2xl font-bold text-gray-800 mb-1">{itemCustomization.menuItem.name}</Text>
                      <Text className="text-xl text-purple-600 font-semibold">${itemCustomization.menuItem.price.toFixed(2)}</Text>
                    </View>
                    <TouchableOpacity onPress={closeModal} className="p-1">
                      <Ionicons name="close" size={24} color="#6B7280" />
                    </TouchableOpacity>
                  </View>

                  <View className="aspect-video rounded-xl overflow-hidden mb-6">
                    <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
                      <Image 
                          source={{ uri: itemCustomization.menuItem.image && itemCustomization.menuItem.image.length > 0 ? itemCustomization.menuItem.image[0] : `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(itemCustomization.menuItem.name)}` }}
                          className="w-full h-full opacity-80" 
                      />
                    </LinearGradient>
                  </View>

                  <View className="mb-6">
                    <Text className="text-lg font-semibold text-gray-700 mb-3">Quantity</Text>
                    <View className="flex-row items-center gap-4">
                      <TouchableOpacity
                        className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
                        onPress={() => dispatch(decrementCustomizationQuantity())}
                      >
                        <Text className="text-xl font-semibold text-purple-600">-</Text>
                      </TouchableOpacity>
                      <Text className="text-2xl font-bold text-gray-800 min-w-[48px] text-center">
                        {itemCustomization.quantity}
                      </Text>
                      <TouchableOpacity
                        className="w-10 h-10 rounded-full border border-purple-200 bg-white justify-center items-center"
                        onPress={() => dispatch(incrementCustomizationQuantity())}
                      >
                        <Text className="text-xl font-semibold text-purple-600">+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View className="mb-6">
                    <Text className="text-lg font-semibold text-gray-700 mb-3">Modifications</Text>
                    <View className="flex-row flex-wrap gap-3">
                      {
                       allModificationsFromState.filter(mod => {
                         return true;
                       }).map((mod) => (
                        <TouchableOpacity
                          key={mod.modification_id}
                          className="flex-row items-center w-[48%] mb-2"
                          onPress={() => handleToggleModification(mod.modification_id)}
                        >
                          <View
                            className={`w-5 h-5 rounded border-2 mr-3 justify-center items-center ${
                              itemCustomization.selectedModIds.includes(mod.modification_id)
                                ? "bg-purple-600 border-purple-600"
                                : "border-gray-300"
                            }`}
                          >
                            {itemCustomization.selectedModIds.includes(mod.modification_id) && (
                              <Ionicons name="checkmark" size={16} color="white" />
                            )}
                          </View>
                          <Text className="text-gray-700 flex-1">{mod.modification} (+${mod.price.toFixed(2)})</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View className="mb-6">
                    <Text className="text-lg font-semibold text-gray-700 mb-3">Special Instructions</Text>
                    <TextInput
                      className="border border-gray-300 rounded-lg p-3 text-base min-h-[80px] bg-white"
                      value={itemCustomization.comments}
                      onChangeText={(text) => dispatch(setCustomizationComments(text))}
                      placeholder="Any special requests or modifications..."
                      placeholderTextColor="#9CA3AF"
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                    />
                  </View>

                  <View className="flex-row gap-4">
                    <TouchableOpacity
                      className="flex-1 border border-gray-300 rounded-lg py-3 items-center"
                      onPress={closeModal}
                    >
                      <Text className="text-lg text-gray-700">Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      className="flex-1 bg-purple-600 rounded-lg py-3 items-center active:bg-purple-700"
                      onPress={handleSaveItemCustomization}
                    >
                      <Text className="text-lg font-semibold text-white">
                        {itemCustomization.mode === 'add' ? 'Add to Cart' : 'Update Item'} - ${currentCustomizationTotal.toFixed(2)}
                      </Text>
                    </TouchableOpacity>
                  </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
