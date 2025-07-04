"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  View, 
  Text, 
  ActivityIndicator, 
  Alert, 
  TouchableOpacity, 
  StyleSheet,
  Animated as RNAnimated,
  useWindowDimensions
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { recordSwipe } from '../services/mlApiService';
import { useAppSelector, useAppDispatch } from '../redux/store';
import { fetchMenuItems } from '../redux/slices/restaurantSlice';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming, 
  Easing 
} from 'react-native-reanimated';
import type { MenuItemData } from '../interfaces';
import SwipeableCard from '../components/SwipeableCard';

const SWIPE_LIMIT = 5;

export default function SwipeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { width: screenWidth } = useWindowDimensions();
  const { userId } = useLocalSearchParams<{ userId: string }>();

  // Animation values
  const headerOpacity = useSharedValue(0);
  const headerTranslateY = useSharedValue(-50);
  const progressBarWidth = useMemo(() => new RNAnimated.Value(0), []);

  const { MenuItems: allMenuItems, status } = useAppSelector(state => state.restaurant);
  const [swipeableItems, setSwipeableItems] = useState<MenuItemData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [swipedCount, setSwipedCount] = useState(0);
  const [isFinishing, setIsFinishing] = useState(false);

  // Entry animations
  useEffect(() => {
    headerOpacity.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
    headerTranslateY.value = withTiming(0, { duration: 800, easing: Easing.out(Easing.cubic) });
  }, []);

  // Update progress bar when currentIndex changes
  useEffect(() => {
    if (swipeableItems.length > 0) {
      const progress = currentIndex / Math.min(SWIPE_LIMIT, swipeableItems.length);
      RNAnimated.timing(progressBarWidth, {
        toValue: progress,
        duration: 300,
        useNativeDriver: false
      }).start();
    }
  }, [currentIndex, swipeableItems.length]);

  // Fetch menu items if needed
  useEffect(() => {
    if (status === 'idle') {
      dispatch(fetchMenuItems());
    }
  }, [status, dispatch]);

  // Prepare swipeable items when menu items are loaded
  useEffect(() => {
    if (allMenuItems.length > 0) {
      const shuffled = [...allMenuItems]
        .filter(item => item.image && item.image.length > 0) // Prefer items with images
        .sort(() => 0.5 - Math.random());
      setSwipeableItems(shuffled.slice(0, Math.max(10, SWIPE_LIMIT * 2))); // Get more items than needed for variety
    }
  }, [allMenuItems]);

  const handleSwipe = useCallback(async (liked: boolean) => {
    if (!userId || currentIndex >= swipeableItems.length) return;

    const item = swipeableItems[currentIndex];
    setSwipedCount(prev => prev + 1);
    
    try {
      if (item.item_id) {
        await recordSwipe(userId, item.item_id, liked);
        console.log(`Recorded swipe for user ${userId}, item ${item.item_id}: ${liked ? 'like' : 'dislike'}`);
      }
    } catch (error) {
      console.error('Failed to record swipe:', error);
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex >= SWIPE_LIMIT || nextIndex >= swipeableItems.length) {
      setIsFinishing(true);
      // Short delay before showing the completion alert
      setTimeout(() => {
        Alert.alert(
          "Thanks for your feedback!",
          "We've updated your taste profile and are preparing personalized recommendations for you.",
          [{ text: "See My Recommendations", onPress: () => router.back() }],
          { cancelable: false }
        );
      }, 500);
    } else {
      setCurrentIndex(nextIndex);
    }
  }, [userId, currentIndex, swipeableItems, router]);

  const handleSkip = useCallback(() => {
    if (isFinishing) return;
    
    Alert.alert(
      "Skip Taste Profile?",
      "You can always come back later to help us learn your preferences.",
      [
        { text: "Continue Swiping", style: "cancel" },
        { text: "Skip", onPress: () => router.back() }
      ]
    );
  }, [router, isFinishing]);

  // Animated styles
  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{ translateY: headerTranslateY.value }]
  }));

  if (status === 'loading' || swipeableItems.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={['#9333ea', '#7e22ce']}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color="#ffffff" />
        <Text style={styles.loadingText}>Finding delicious items for you...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#9333ea', '#7e22ce']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      
      {/* Decorative food icons background */}
      <View style={styles.patternContainer}>
        {[...Array(20)].map((_, i) => (
          <MaterialCommunityIcons
            key={i}
            name={[
              'food', 'food-apple', 'food-croissant', 'food-drumstick', 
              'food-fork-drink', 'pizza', 'hamburger', 'noodles', 'cupcake'
            ][i % 9] as any}
            size={24}
            color="rgba(255,255,255,0.1)"
            style={{
              position: 'absolute',
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              transform: [{ rotate: `${Math.random() * 360}deg` }]
            }}
          />
        ))}
      </View>
      
      {/* Header */}
      <Animated.View style={[styles.header, headerAnimatedStyle]}>
        <Text style={styles.title}>Help Us Learn Your Taste</Text>
        <Text style={styles.subtitle}>Swipe right if you like it, left if you don't</Text>
        
        {/* Progress bar */}
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            {currentIndex}/{Math.min(SWIPE_LIMIT, swipeableItems.length)}
          </Text>
          <View style={styles.progressBarBackground}>
            <RNAnimated.View 
              style={[
                styles.progressBarFill, 
                { 
                  width: progressBarWidth.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%']
                  }) 
                }
              ]} 
            />
          </View>
        </View>
      </Animated.View>
      
      {/* Cards container */}
      <View style={styles.cardsContainer}>
        {swipeableItems.map((item, index) => {
          if (index < currentIndex) return null;
          return (
            <SwipeableCard
              key={item.item_id}
              item={item}
              isActive={index === currentIndex}
              onSwipe={handleSwipe}
            />
          );
        }).reverse()}
      </View>
      
      {/* Skip button */}
      <TouchableOpacity 
        style={styles.skipButton} 
        onPress={handleSkip}
        disabled={isFinishing}
      >
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>
      
      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <View style={[styles.instructionItem, styles.dislikeInstruction]}>
          <MaterialCommunityIcons name="gesture-swipe-left" size={24} color="#ff4d4d" />
          <Text style={styles.instructionText}>Swipe left to pass</Text>
        </View>
        <View style={[styles.instructionItem, styles.likeInstruction]}>
          <MaterialCommunityIcons name="gesture-swipe-right" size={24} color="#4CAF50" />
          <Text style={styles.instructionText}>Swipe right to like</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#9333ea',
  },
  patternContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#9333ea',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 18,
    color: 'white',
    fontWeight: '600',
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginBottom: 24,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  progressText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 10,
  },
  progressBarBackground: {
    flex: 1,
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: 'white',
    borderRadius: 4,
  },
  cardsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 100,
  },
  skipButton: {
    position: 'absolute',
    right: 20,
    top: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
  },
  skipText: {
    color: 'white',
    fontWeight: '600',
  },
  instructionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  dislikeInstruction: {
    marginRight: 10,
  },
  likeInstruction: {
    marginLeft: 10,
  },
  instructionText: {
    color: 'white',
    marginLeft: 8,
    fontWeight: '500',
  },
}); 