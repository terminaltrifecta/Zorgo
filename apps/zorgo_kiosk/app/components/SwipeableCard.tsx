import React, { useState, useEffect } from 'react';
import { View, Text, Image, StyleSheet, useWindowDimensions, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PanGestureHandler } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  useAnimatedGestureHandler,
  runOnJS,
  interpolate,
  Extrapolate,
  withTiming,
  withSequence,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { BaseMenuItem } from '../interfaces';

const ROTATION_RANGE = 30;
const SWIPE_THRESHOLD_PERCENTAGE = 0.3;

interface SwipeableCardProps {
  item: any; // Using any for now since this component needs refactoring
  isActive: boolean;
  onSwipe: (liked: boolean) => void;
}

const SwipeableCard: React.FC<SwipeableCardProps> = ({ item, isActive, onSwipe }) => {
  const { width: screenWidth } = useWindowDimensions();
  const SWIPE_THRESHOLD = screenWidth * SWIPE_THRESHOLD_PERCENTAGE;
  
  // Animation values
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(isActive ? 0.95 : 0.85);
  const likeOpacity = useSharedValue(0);
  const dislikeOpacity = useSharedValue(0);
  const cardOpacity = useSharedValue(1);
  const cardRotateY = useSharedValue(0);
  const isFlipped = useState(false)[0];

  // Entry animation when card becomes active
  useEffect(() => {
    if (isActive) {
      scale.value = withSequence(
        withTiming(1.05, { duration: 300, easing: Easing.out(Easing.exp) }),
        withTiming(1, { duration: 200 })
      );
      cardRotateY.value = withSequence(
        withTiming(10, { duration: 150 }),
        withTiming(-10, { duration: 150 }),
        withTiming(0, { duration: 150 })
      );
    }
  }, [isActive]);

  // Handle swipe gestures
  const gestureHandler = useAnimatedGestureHandler({
    onStart: (_, ctx: any) => {
      ctx.startX = translateX.value;
      ctx.startY = translateY.value;
    },
    onActive: (event, ctx) => {
      translateX.value = ctx.startX + event.translationX;
      translateY.value = ctx.startY + event.translationY / 3; // Reduce vertical movement

      // Show like/dislike indicators based on swipe direction
      if (translateX.value > 50) {
        likeOpacity.value = interpolate(
          translateX.value,
          [50, 150],
          [0, 1],
          Extrapolate.CLAMP
        );
        dislikeOpacity.value = 0;
      } else if (translateX.value < -50) {
        dislikeOpacity.value = interpolate(
          Math.abs(translateX.value),
          [50, 150],
          [0, 1],
          Extrapolate.CLAMP
        );
        likeOpacity.value = 0;
      } else {
        likeOpacity.value = 0;
        dislikeOpacity.value = 0;
      }
    },
    onEnd: (event) => {
      if (Math.abs(translateX.value) > SWIPE_THRESHOLD) {
        // Swipe out animation
        const liked = translateX.value > 0;
        translateX.value = withSpring(
          liked ? screenWidth * 1.5 : -screenWidth * 1.5,
          { damping: 50 }
        );
        translateY.value = withSpring(0);
        cardOpacity.value = withTiming(0, { duration: 300 });
        scale.value = withTiming(0.8, { duration: 300 });
        
        // Trigger callback after animation
        runOnJS(onSwipe)(liked);
      } else {
        // Return to center if not swiped far enough
        translateX.value = withSpring(0, { damping: 15 });
        translateY.value = withSpring(0, { damping: 15 });
        likeOpacity.value = withTiming(0, { duration: 200 });
        dislikeOpacity.value = withTiming(0, { duration: 200 });
      }
    },
  });

  // Manual swipe buttons handlers
  const handleLikePress = () => {
    likeOpacity.value = withTiming(1, { duration: 200 });
    translateX.value = withSpring(screenWidth * 1.5, { damping: 50 });
    cardOpacity.value = withTiming(0, { duration: 300 });
    scale.value = withTiming(0.8, { duration: 300 });
    onSwipe(true);
  };

  const handleDislikePress = () => {
    dislikeOpacity.value = withTiming(1, { duration: 200 });
    translateX.value = withSpring(-screenWidth * 1.5, { damping: 50 });
    cardOpacity.value = withTiming(0, { duration: 300 });
    scale.value = withTiming(0.8, { duration: 300 });
    onSwipe(false);
  };

  // Animated styles
  const animatedStyle = useAnimatedStyle(() => {
    const rotateZ = interpolate(
      translateX.value,
      [-screenWidth / 2, 0, screenWidth / 2],
      [-ROTATION_RANGE, 0, ROTATION_RANGE],
      Extrapolate.CLAMP
    );

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotateZ: `${rotateZ}deg` },
        { rotateY: `${cardRotateY.value}deg` },
        { scale: scale.value }
      ],
      opacity: cardOpacity.value,
    };
  });

  const likeStyle = useAnimatedStyle(() => ({
    opacity: likeOpacity.value,
    transform: [
      { scale: interpolate(likeOpacity.value, [0, 1], [0.8, 1.2]) },
      { rotate: `-${interpolate(likeOpacity.value, [0, 1], [30, 20])}deg` }
    ],
  }));

  const dislikeStyle = useAnimatedStyle(() => ({
    opacity: dislikeOpacity.value,
    transform: [
      { scale: interpolate(dislikeOpacity.value, [0, 1], [0.8, 1.2]) },
      { rotate: `${interpolate(dislikeOpacity.value, [0, 1], [30, 20])}deg` }
    ],
  }));

  if (!isActive) {
    return null;
  }

  // Extract ingredients from item
  const ingredients = item.ingredients ? 
    (Array.isArray(item.ingredients) ? item.ingredients : [item.ingredients]) : 
    [];

  return (
    <View style={styles.container} pointerEvents="box-none">
      <PanGestureHandler onGestureEvent={gestureHandler}>
        <Animated.View style={[styles.card, animatedStyle]}>
          {/* Image with gradient overlay */}
          <Image 
            source={{ 
              uri: item.image?.[0] || `https://via.placeholder.com/400x300.png?text=${encodeURIComponent(item.name)}` 
            }} 
            style={styles.image} 
          />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0.9)']}
            locations={[0.5, 0.8, 1]}
            style={styles.gradient}
          />

          {/* Like stamp */}
          <Animated.View style={[styles.stampContainer, styles.likeStamp, likeStyle]}>
            <Text style={styles.stampText}>YUM!</Text>
          </Animated.View>

          {/* Dislike stamp */}
          <Animated.View style={[styles.stampContainer, styles.dislikeStamp, dislikeStyle]}>
            <Text style={styles.stampText}>PASS</Text>
          </Animated.View>

          {/* Item details */}
          <View style={styles.contentContainer}>
            <Text style={styles.title}>{item.name}</Text>
            
            {/* Ingredients list */}
            <View style={styles.ingredientsContainer}>
              {ingredients.length > 0 ? (
                ingredients.slice(0, 3).map((ing, idx) => (
                  <View key={idx} style={styles.ingredientBadge}>
                    <Text style={styles.ingredientText}>{ing}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.noIngredientsText}>No ingredients listed</Text>
              )}
              {ingredients.length > 3 && (
                <Text style={styles.moreIngredientsText}>+{ingredients.length - 3} more</Text>
              )}
            </View>
            
            <Text style={styles.price}>${item.price.toFixed(2)}</Text>
          </View>

          {/* Manual swipe buttons */}
          <View style={styles.buttonsContainer}>
            <Pressable 
              style={styles.actionButton} 
              onPress={handleDislikePress}
              android_ripple={{ color: 'rgba(255,255,255,0.1)', borderless: true }}
            >
              <MaterialCommunityIcons name="close-circle" size={64} color="#ff4d4d" />
            </Pressable>
            
            <Pressable 
              style={styles.actionButton} 
              onPress={handleLikePress}
              android_ripple={{ color: 'rgba(255,255,255,0.1)', borderless: true }}
            >
              <MaterialCommunityIcons name="heart-circle" size={64} color="#4CAF50" />
            </Pressable>
          </View>
        </Animated.View>
      </PanGestureHandler>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '90%',
    height: '90%',
    borderRadius: 24,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 15,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
  },
  contentContainer: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    marginBottom: 10,
  },
  ingredientsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 15,
  },
  ingredientBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  ingredientText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  noIngredientsText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontStyle: 'italic',
  },
  moreIngredientsText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    alignSelf: 'center',
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    backgroundColor: '#9333ea',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: 'hidden',
    alignSelf: 'flex-start',
    marginTop: 10,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  stampContainer: {
    position: 'absolute',
    top: '25%',
    width: 150,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 5,
    borderRadius: 75,
    transform: [{ rotate: '-30deg' }],
  },
  likeStamp: {
    right: '10%',
    borderColor: '#4CAF50',
    backgroundColor: 'rgba(76, 175, 80, 0.3)',
  },
  dislikeStamp: {
    left: '10%',
    borderColor: '#ff4d4d',
    backgroundColor: 'rgba(255, 77, 77, 0.3)',
  },
  stampText: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  buttonsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingHorizontal: 20,
  },
  actionButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
});

export default SwipeableCard;
