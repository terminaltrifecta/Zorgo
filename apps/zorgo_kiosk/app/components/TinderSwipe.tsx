import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Dimensions,
  Animated,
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

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const SWIPE_THRESHOLD = screenWidth * 0.3;

interface TinderSwipeProps {
  user: User;
  onSwipeComplete: () => void;
  onSkip: () => void;
}

interface SwipeableItem extends MenuItemData {
  mlScore: number;
}

const TinderSwipe: React.FC<TinderSwipeProps> = ({ user, onSwipeComplete, onSkip }) => {
  const [items, setItems] = useState<SwipeableItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [swipeCount, setSwipeCount] = useState(0);
  const pan = useRef(new Animated.ValueXY()).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;

  const MIN_SWIPES = 5; // Minimum swipes before allowing skip
  const MAX_SWIPES = 10; // Maximum swipes before auto-complete

  useEffect(() => {
    loadRecommendations();
  }, []);

  const loadRecommendations = async () => {
    try {
      setLoading(true);
      
      // Get recommendations from ML API
      const mlResponse = await getRecommendations(user, 15);
      
      // Get detailed item information
      const itemIds = mlResponse.recommendations.map(rec => rec.item_id);
      const itemDetails = await getItemDetails(itemIds);
      
      // Combine ML recommendations with item details
      const swipeableItems: SwipeableItem[] = itemDetails.map(item => {
        const mlRec = mlResponse.recommendations.find(rec => rec.item_id == item.item_id);
        return {
          ...item,
          mlScore: mlRec?.score || 0,
        };
      });

      setItems(swipeableItems);
      setLoading(false);
    } catch (error) {
      console.error('Error loading recommendations:', error);
      setLoading(false);
      // Fallback: continue without recommendations
      onSwipeComplete();
    }
  };

  const handleSwipe = async (direction: 'left' | 'right') => {
    if (currentIndex >= items.length) return;

    const currentItem = items[currentIndex];
    const action = direction === 'right' ? 'like' : 'dislike';

    try {
      // Record swipe in ML API using new API structure
      await recordSwipe(user, currentItem.item_id!, action);

      console.log(`User ${user.customer_id} swiped ${action} on ${currentItem.name}`);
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
        style={[
          {
            position: 'absolute',
            width: '90%',
            height: '70%',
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
          </View>
          
          {/* Item Details */}
          <View className="p-6 bg-white">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-3xl font-bold text-gray-800 flex-1" numberOfLines={2}>
                {currentItem.name}
              </Text>
              <Text className="text-2xl font-bold text-purple-600 ml-4">
                ${currentItem.price.toFixed(2)}
              </Text>
            </View>
            
            {currentItem.ingredients && currentItem.ingredients.length > 0 && (
              <Text className="text-gray-600 text-lg mb-4" numberOfLines={3}>
                {Array.isArray(currentItem.ingredients) 
                  ? currentItem.ingredients.join(', ')
                  : currentItem.ingredients}
              </Text>
            )}
            
            <View className="flex-row items-center justify-center">
              <View className="flex-row items-center bg-purple-100 px-3 py-1 rounded-full">
                <Ionicons name="star" size={16} color="#9333EA" />
                <Text className="text-purple-700 font-semibold ml-1">
                  {(currentItem.mlScore * 100).toFixed(0)}% Match
                </Text>
              </View>
            </View>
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
            height: '70%',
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
          <Ionicons name="restaurant" size={40} color="white" />
        </LinearGradient>
        <Text className="text-2xl font-bold text-gray-800 mb-2">Finding Your Perfect Match!</Text>
        <Text className="text-gray-600 text-center px-8">
          {user.first_name ? `Hey ${user.first_name}! ` : ''}We're analyzing your taste preferences...
        </Text>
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
        <Text className="text-xl text-gray-600 text-center mb-8">
          We've learned your preferences. Let's see your personalized menu!
        </Text>
        <TouchableOpacity
          className="bg-purple-600 px-8 py-4 rounded-2xl"
          onPress={onSwipeComplete}
        >
          <Text className="text-white text-xl font-semibold">Continue to Menu</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-purple-50">
      {/* Header */}
      <View className="pt-12 pb-4 px-6">
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-3xl font-bold text-gray-800">Discover Your Taste</Text>
            <Text className="text-gray-600">
              {user.first_name ? `Welcome back, ${user.first_name}!` : 'Welcome!'} Swipe to find foods you'll love
            </Text>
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
            ← Swipe left to pass • Swipe right to like →
          </Text>
        </View>
      </View>
    </View>
  );
};

export default TinderSwipe; 