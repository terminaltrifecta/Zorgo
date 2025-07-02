import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { 
  getRecommendations, 
  recordSwipe, 
  getItemDetails,
  type MLRecommendation,
  type User 
} from '../services/mlApiService';
import type { MenuItemData } from '../interfaces';
import { config } from '../config/environment';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const SWIPE_THRESHOLD = screenWidth * 0.3;

interface TinderSwipeProps {
  user: User;
  onSwipeComplete: () => void;
  onSkip: () => void;
}

interface SwipeableItem {
  item_id: number;
  name: string;
  ingredients: string[];
  similarity_score: number;
  confidence: number;
  price?: number;
  image?: string[];
  recommendation_reason?: string;
  similar_to_items?: number[];
}

const ML_API_BASE_URL = config.ML_API_URL;

const TinderSwipe: React.FC<TinderSwipeProps> = ({ user, onSwipeComplete, onSkip }) => {
  const [items, setItems] = useState<SwipeableItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [swipeCount, setSwipeCount] = useState(0);
  const [explanation, setExplanation] = useState<string>('');
  const [swipedItems, setSwipedItems] = useState<number[]>([]);
  const [likedItems, setLikedItems] = useState<number[]>([]);
  const [dislikedItems, setDislikedItems] = useState<number[]>([]);
  const [sessionStats, setSessionStats] = useState<any>(null);
  const pan = useRef(new Animated.ValueXY()).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;

  // PanResponder for swipe gestures
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to horizontal swipes
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderGrant: () => {
        // Set initial values when gesture starts
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
      },
      onPanResponderMove: (evt, gestureState) => {
        // Update pan values during gesture
        pan.setValue({ x: gestureState.dx, y: gestureState.dy });
      },
      onPanResponderRelease: (evt, gestureState) => {
        pan.flattenOffset();
        
        // Determine if swipe was strong enough
        const swipeThreshold = SWIPE_THRESHOLD;
        const velocityThreshold = 0.3;
        
        if (gestureState.dx > swipeThreshold || gestureState.vx > velocityThreshold) {
          // Swipe right (like)
          handleSwipe('right');
        } else if (gestureState.dx < -swipeThreshold || gestureState.vx < -velocityThreshold) {
          // Swipe left (dislike)
          handleSwipe('left');
        } else {
          // Snap back to center
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  const MIN_SWIPES = 5; // Minimum swipes before allowing skip
  const MAX_SWIPES = 10; // Maximum swipes before auto-complete

  useEffect(() => {
    loadSmartRecommendations();
  }, []);

  const loadSmartRecommendations = async () => {
    try {
      setLoading(true);
      
      console.log('🔄 Loading smart recommendations for:', user.customer_id, '(as string:', user.customer_id.toString(), ')');
      console.log('📊 Current session state:', { swipedItems, likedItems, dislikedItems });
      
      // Use smart adaptive recommendations
      const response = await fetch(`${ML_API_BASE_URL}/api/v1/ml/smart-swipe-recommendations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_id: user.customer_id.toString(),
          swiped_items: swipedItems,
          liked_items: likedItems,
          disliked_items: dislikedItems,
          top_k: 15
        })
      });
      
      console.log('📡 API Response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`API Error: ${response.status} - ${errorText}`);
      }
      
      const data = await response.json();
      console.log('📦 API Response data:', data);
      
      if (data.success && data.recommendations && Array.isArray(data.recommendations)) {
        // Transform ML API response to SwipeableItem format
        const swipeableItems: SwipeableItem[] = data.recommendations.map((rec: any) => ({
          item_id: rec.item_id,
          name: rec.name,
          ingredients: rec.ingredients || [],
          similarity_score: rec.similarity_score,
          confidence: rec.confidence,
          price: 12.99, // Default price - could be fetched from database
          image: [],
          recommendation_reason: rec.recommendation_reason,
          similar_to_items: rec.similar_to_items
        }));

        setItems(swipeableItems);
        setSessionStats(data.session_stats);
        console.log(`🧠 Loaded ${swipeableItems.length} SMART recommendations for ${user.first_name || user.customer_id}`);
        console.log(`📊 Strategy: ${data.session_stats?.recommendation_strategy}, Phase: ${data.session_stats?.learning_phase}`);
      } else {
        console.error('❌ Invalid API response structure:', data);
        throw new Error(`Invalid response: success=${data.success}, recommendations=${data.recommendations ? 'exists' : 'missing'}`);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('❌ Error loading smart recommendations:', error);
      
      // 🆘 FALLBACK: Create mock recommendations to prevent app crash
      console.log('🔄 Using fallback mock recommendations...');
      
      const fallbackItems: SwipeableItem[] = [
        {
          item_id: 1,
          name: "Carne Asada Taco",
          ingredients: ["steak", "onions", "cilantro"],
          similarity_score: 0.8,
          confidence: 80,
          price: 3.99,
          image: [],
          recommendation_reason: "fallback_popular"
        },
        {
          item_id: 2,
          name: "Chicken Taco",
          ingredients: ["chicken", "lettuce", "cheese"],
          similarity_score: 0.75,
          confidence: 75,
          price: 3.49,
          image: [],
          recommendation_reason: "fallback_popular"
        },
        {
          item_id: 285,
          name: "California Burrito",
          ingredients: ["chicken", "cheese", "rice", "beans"],
          similarity_score: 0.7,
          confidence: 70,
          price: 8.99,
          image: [],
          recommendation_reason: "fallback_popular"
        },
        {
          item_id: 290,
          name: "California Quesadilla",
          ingredients: ["chicken", "cheese", "bacon", "avocado"],
          similarity_score: 0.65,
          confidence: 65,
          price: 7.99,
          image: [],
          recommendation_reason: "fallback_popular"
        },
        {
          item_id: 300,
          name: "Taco Salad Bowl",
          ingredients: ["beef", "lettuce", "cheese", "rice"],
          similarity_score: 0.6,
          confidence: 60,
          price: 9.99,
          image: [],
          recommendation_reason: "fallback_popular"
        }
      ];
      
      setItems(fallbackItems);
      setSessionStats({
        total_swiped: 0,
        total_liked: 0,
        total_disliked: 0,
        learning_phase: "fallback",
        recommendation_strategy: "fallback_mode"
      });
      
      console.log('✅ Fallback recommendations loaded - app will continue working');
      setLoading(false);
    }
  };

  const loadExplanation = async (itemId: number) => {
    try {
      const response = await fetch(`${ML_API_BASE_URL}/api/v1/ml/explain/${user.customer_id.toString()}/${itemId}`);
      const data = await response.json();
      
      if (data.success) {
        setExplanation(data.explanation);
      }
    } catch (error) {
      console.error('Error loading explanation:', error);
    }
  };

  useEffect(() => {
    if (currentIndex < items.length) {
      const currentItem = items[currentIndex];
      loadExplanation(currentItem.item_id);
    }
  }, [currentIndex, items]);

  const handleSwipe = async (direction: 'left' | 'right') => {
    if (currentIndex >= items.length) return;

    const currentItem = items[currentIndex];
    const liked = direction === 'right';

    // Update session tracking
    const newSwipedItems = [...swipedItems, currentItem.item_id];
    const newLikedItems = liked ? [...likedItems, currentItem.item_id] : likedItems;
    const newDislikedItems = !liked ? [...dislikedItems, currentItem.item_id] : dislikedItems;
    
    setSwipedItems(newSwipedItems);
    setLikedItems(newLikedItems);
    setDislikedItems(newDislikedItems);

    try {
      // Record swipe in ML API
      const response = await fetch(`${ML_API_BASE_URL}/api/v1/ml/swipe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_id: user.customer_id.toString(),
          item_id: currentItem.item_id,
          liked: liked
        })
      });

      const data = await response.json();
      
      if (data.success) {
        console.log(`✅ ${data.message} - ${currentItem.name}`);
      }
    } catch (error) {
      console.error('Error recording swipe:', error);
      // Continue even if swipe recording fails
    }

    // Animate card out
    Animated.parallel([
      Animated.timing(pan.x, {
        toValue: direction === 'right' ? screenWidth : -screenWidth,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }),
    ]).start(() => {
      // Reset animations and move to next card
      pan.setValue({ x: 0, y: 0 });
      opacity.setValue(1);
      scale.setValue(1);
      
      const newIndex = currentIndex + 1;
      setCurrentIndex(newIndex);
      setSwipeCount(swipeCount + 1);

      // 🧠 SMART ADAPTATION: Load new recommendations if we're running low
      if (newIndex >= items.length - 3 && swipeCount + 1 < MAX_SWIPES) {
        console.log('🔄 Loading more smart recommendations...');
        loadSmartRecommendations();
      }

      // Check if we should complete the swipe session
      if (newIndex >= items.length || swipeCount + 1 >= MAX_SWIPES) {
        onSwipeComplete();
      }
    });
  };

  const handleButtonSwipe = (direction: 'left' | 'right') => {
    // Add button press animation
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: false,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: false,
      }),
    ]).start();

    handleSwipe(direction);
  };

  const renderCurrentCard = () => {
    if (currentIndex >= items.length) return null;
    
    const currentItem = items[currentIndex];
    
    const rotateZ = pan.x.interpolate({
      inputRange: [-screenWidth, 0, screenWidth],
      outputRange: ['-30deg', '0deg', '30deg'],
      extrapolate: 'clamp',
    });

    const likeOpacity = pan.x.interpolate({
      inputRange: [0, SWIPE_THRESHOLD],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    });

    const nopeOpacity = pan.x.interpolate({
      inputRange: [-SWIPE_THRESHOLD, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          {
            position: 'absolute',
            width: '90%',
            height: '75%',
            transform: [
              { translateX: pan.x },
              { translateY: pan.y },
              { rotate: rotateZ },
              { scale: scale },
            ],
            opacity: opacity,
          },
        ]}
      >
        <View className="flex-1 bg-white rounded-3xl shadow-2xl overflow-hidden">
          {/* Image */}
          <View className="flex-1 relative">
            <LinearGradient colors={["#A855F7", "#9333EA"]} className="flex-1">
              <Image 
                source={{ 
                  uri: currentItem.image && currentItem.image.length > 0 
                    ? currentItem.image[0] 
                    : `https://via.placeholder.com/400x300.png?text=${encodeURIComponent(currentItem.name)}`
                }}
                className="w-full h-full opacity-90" 
                resizeMode="cover" 
              />
            </LinearGradient>
            
            {/* Swipe Indicators */}
            <Animated.View 
              style={[
                {
                  position: 'absolute',
                  top: 50,
                  right: 30,
                  transform: [{ rotate: '-30deg' }],
                  opacity: likeOpacity,
                },
              ]}
            >
              <View className="bg-green-500 px-4 py-2 rounded-xl border-4 border-white">
                <Text className="text-white text-2xl font-bold">LIKE</Text>
              </View>
            </Animated.View>

            <Animated.View 
              style={[
                {
                  position: 'absolute',
                  top: 50,
                  left: 30,
                  transform: [{ rotate: '30deg' }],
                  opacity: nopeOpacity,
                },
              ]}
            >
              <View className="bg-red-500 px-4 py-2 rounded-xl border-4 border-white">
                <Text className="text-white text-2xl font-bold">NOPE</Text>
              </View>
            </Animated.View>

            {/* Confidence Badge */}
            <View className="absolute top-4 left-4">
              <View className="bg-white/90 px-3 py-1 rounded-full flex-row items-center">
                <Ionicons name="analytics" size={16} color="#9333EA" />
                <Text className="text-purple-700 font-bold ml-1">
                  {currentItem.confidence.toFixed(0)}% Match
                </Text>
              </View>
            </View>

            {/* Smart Recommendation Badge */}
            {currentItem.recommendation_reason && (
              <View className="absolute top-4 right-4">
                <View className="bg-blue-500/90 px-3 py-1 rounded-full flex-row items-center">
                  <Ionicons 
                    name={
                      currentItem.recommendation_reason.includes('similar') ? 'heart' :
                      currentItem.recommendation_reason.includes('diverse') ? 'compass' : 'bulb'
                    } 
                    size={14} 
                    color="white" 
                  />
                  <Text className="text-white font-semibold ml-1 text-xs">
                    {currentItem.recommendation_reason.includes('similar') ? 'SIMILAR' :
                     currentItem.recommendation_reason.includes('diverse') ? 'EXPLORE' : 'SMART'}
                  </Text>
                </View>
              </View>
            )}
          </View>
          
          {/* Item Details */}
          <View className="p-6 bg-white">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-3xl font-bold text-gray-800 flex-1" numberOfLines={2}>
                {currentItem.name}
              </Text>
              <Text className="text-2xl font-bold text-purple-600 ml-4">
                ${currentItem.price?.toFixed(2) || '12.99'}
              </Text>
            </View>

            {/* Smart Context */}
            {currentItem.similar_to_items && currentItem.similar_to_items.length > 0 && (
              <View className="mb-3">
                <View className="bg-blue-50 px-3 py-2 rounded-lg">
                  <View className="flex-row items-center mb-1">
                    <Ionicons name="link" size={14} color="#3B82F6" />
                    <Text className="text-blue-700 font-semibold ml-1 text-sm">Similar to items you liked</Text>
                  </View>
                  <Text className="text-blue-600 text-xs">
                    {currentItem.similar_to_items.join(', ')}
                  </Text>
                </View>
              </View>
            )}
            
            {/* Real Ingredients */}
            {currentItem.ingredients && currentItem.ingredients.length > 0 && (
              <View className="mb-4">
                <Text className="text-gray-500 text-sm font-semibold mb-2">INGREDIENTS</Text>
                <View className="flex-row flex-wrap">
                  {currentItem.ingredients.slice(0, 6).map((ingredient, index) => (
                    <View key={index} className="bg-purple-100 px-3 py-1 rounded-full mr-2 mb-2">
                      <Text className="text-purple-700 text-sm font-medium capitalize">
                        {ingredient}
                      </Text>
                    </View>
                  ))}
                  {currentItem.ingredients.length > 6 && (
                    <View className="bg-gray-100 px-3 py-1 rounded-full">
                      <Text className="text-gray-600 text-sm">
                        +{currentItem.ingredients.length - 6} more
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}
            
            {/* AI Explanation */}
            {explanation && (
              <View className="bg-purple-50 p-3 rounded-xl">
                <View className="flex-row items-center mb-1">
                  <Ionicons name="bulb" size={16} color="#9333EA" />
                  <Text className="text-purple-700 font-semibold ml-1">Why this recommendation?</Text>
                </View>
                <Text className="text-gray-700 text-sm leading-5">
                  {explanation}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderBackgroundCards = () => {
    return items.slice(currentIndex + 1, currentIndex + 3).map((item, index) => (
      <View
        key={`${item.item_id}-${index}`}
        style={[
          {
            position: 'absolute',
            width: '90%',
            height: '75%',
            transform: [
              { scale: 1 - (index + 1) * 0.05 },
              { translateY: (index + 1) * 10 },
            ],
            zIndex: -index - 1,
          },
        ]}
      >
        <View className="flex-1 bg-gray-100 rounded-3xl shadow-lg" />
      </View>
    ));
  };

  if (loading) {
    return (
      <View className="flex-1 bg-purple-50 justify-center items-center">
        <LinearGradient colors={["#A855F7", "#9333EA"]} className="w-20 h-20 rounded-full justify-center items-center mb-4">
          <Ionicons name="bulb" size={40} color="white" />
        </LinearGradient>
        <Text className="text-2xl font-bold text-gray-800 mb-2">
          {swipeCount === 0 ? 'Analyzing Your Taste Profile!' : 'Learning Your Preferences!'}
        </Text>
        <Text className="text-gray-600 text-center px-8 mb-4">
          {user.first_name ? `Hey ${user.first_name}! ` : ''}
          {swipeCount === 0 
            ? 'We\'re using real ingredient data to find your perfect matches...'
            : `Adapting recommendations based on your ${likedItems.length} likes...`
          }
        </Text>
        <View className="mt-4 bg-white/80 px-4 py-2 rounded-full">
          <Text className="text-purple-700 font-semibold">
            🧠 AI-Powered • 🍽️ Ingredient-Based • 
            {sessionStats?.learning_phase === 'exploration' ? ' 🌟 Exploring' : ' 🎯 Refining'}
          </Text>
        </View>
      </View>
    );
  }

  if (currentIndex >= items.length) {
    return (
      <View className="flex-1 bg-purple-50 justify-center items-center px-8">
        <LinearGradient colors={["#A855F7", "#9333EA"]} className="w-24 h-24 rounded-full justify-center items-center mb-6">
          <Ionicons name="checkmark" size={48} color="white" />
        </LinearGradient>
        <Text className="text-3xl font-bold text-gray-800 mb-4 text-center">Perfect!</Text>
        <Text className="text-xl text-gray-600 text-center mb-4">
          We've learned your ingredient preferences and taste profile.
        </Text>
        <Text className="text-lg text-purple-700 text-center mb-4 font-semibold">
          {likedItems.length > 0 
            ? `You loved ${likedItems.length} items! Your personalized menu is ready! 🎯`
            : 'Your personalized menu is ready! 🎯'
          }
        </Text>
        {sessionStats && (
          <View className="bg-white/80 px-4 py-2 rounded-full mb-6">
            <Text className="text-gray-700 text-sm text-center">
              Strategy: {sessionStats.learning_phase} • {sessionStats.total_liked} likes • {sessionStats.total_disliked} passes
            </Text>
          </View>
        )}
        <TouchableOpacity
          className="bg-purple-600 px-8 py-4 rounded-2xl"
          onPress={onSwipeComplete}
        >
          <Text className="text-white text-xl font-semibold">See My Recommendations</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-purple-50">
      {/* Header */}
      <View className="pt-12 pb-4 px-6">
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-1">
            <Text className="text-3xl font-bold text-gray-800">Discover Your Taste</Text>
            <Text className="text-gray-600">
              {user.first_name ? `Welcome back, ${user.first_name}!` : 'Welcome!'} 
              {sessionStats?.learning_phase === 'exploration' ? ' Exploring diverse options' : 
               sessionStats?.learning_phase === 'refinement' ? ' Refining your preferences' : 
               ' AI-powered ingredient matching'}
            </Text>
            {sessionStats && likedItems.length > 0 && (
              <Text className="text-purple-600 text-sm font-medium mt-1">
                💜 {likedItems.length} likes • Strategy: {sessionStats.learning_phase}
              </Text>
            )}
          </View>
          <TouchableOpacity
            className={`px-4 py-2 rounded-full ${swipeCount >= MIN_SWIPES ? 'bg-gray-600' : 'bg-gray-300'}`}
            disabled={swipeCount < MIN_SWIPES}
            onPress={onSkip}
          >
            <Text className={`font-semibold ${swipeCount >= MIN_SWIPES ? 'text-white' : 'text-gray-500'}`}>
              Skip ({swipeCount}/{MIN_SWIPES})
            </Text>
          </TouchableOpacity>
        </View>
        
        {/* Progress */}
        <View className="flex-row items-center">
          <View className="flex-1 bg-gray-200 rounded-full h-2 mr-3">
            <View 
              className="bg-purple-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${Math.min((swipeCount / MAX_SWIPES) * 100, 100)}%` }}
            />
          </View>
          <Text className="text-gray-600 font-medium">{swipeCount}/{MAX_SWIPES}</Text>
        </View>
      </View>

      {/* Cards */}
      <View className="flex-1 items-center justify-center px-4">
        {renderBackgroundCards()}
        {renderCurrentCard()}
      </View>

      {/* Action Buttons */}
      <View className="flex-row justify-center items-center px-8 pb-12 gap-8">
        <TouchableOpacity
          className="w-16 h-16 bg-red-500 rounded-full justify-center items-center shadow-lg active:scale-95"
          onPress={() => handleButtonSwipe('left')}
        >
          <Ionicons name="close" size={32} color="white" />
        </TouchableOpacity>
        
        <TouchableOpacity
          className="w-20 h-20 bg-purple-600 rounded-full justify-center items-center shadow-lg active:scale-95"
          onPress={() => handleButtonSwipe('right')}
        >
          <Ionicons name="heart" size={36} color="white" />
        </TouchableOpacity>
      </View>

      {/* Instructions */}
      <View className="absolute bottom-32 left-0 right-0 items-center">
        <View className="bg-white/90 px-6 py-2 rounded-full">
          <Text className="text-gray-600 text-center">
            ← Pass • Like → • Real ingredient analysis
          </Text>
        </View>
      </View>
    </View>
  );
};

export default TinderSwipe; 