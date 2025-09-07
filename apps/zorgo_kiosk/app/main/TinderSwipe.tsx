import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Dimensions, Image, ActivityIndicator, Alert } from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  Extrapolate,
  runOnJS,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getRecommendedItems, processTinderSwipe } from '../services/mlApiService';
import { fetchMenuItems } from '../redux/slices/restaurantSlice';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { setCustomerInfo } from '../redux/slices/salesSlice';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.4;

export default function TinderSwipe() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { phoneNumber, franchiseId } = useLocalSearchParams<{ phoneNumber: string; franchiseId: string }>();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [swipedItems, setSwipedItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { MenuItems, status } = useAppSelector(state => state.restaurant);

  const itemsToSwipe = useMemo(() => {
    // Let's use a good variety of items for swiping
    return MenuItems.filter(item => item.variants?.[0]?.price > 0).slice(0, 15);
  }, [MenuItems]);

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const currentItemRef = useRef(itemsToSwipe[currentIndex]);

  useEffect(() => {
    if (franchiseId) {
      dispatch(fetchMenuItems(parseInt(franchiseId, 10)));
    }
  }, [dispatch, franchiseId]);

  useEffect(() => {
    if (status === 'succeeded' && itemsToSwipe.length > 0) {
      setIsLoading(false);
      currentItemRef.current = itemsToSwipe[currentIndex];
    } else if (status === 'failed') {
      setIsLoading(false);
      Alert.alert('Error', 'Could not load menu items to swipe.');
    }
  }, [status, itemsToSwipe, currentIndex]);

  const onGestureEvent = (event: any) => {
    x.value = event.nativeEvent.translationX;
    y.value = event.nativeEvent.translationY;
  };

  const handleSwipeComplete = async (liked: boolean) => {
    const item = currentItemRef.current;
    if (!item) return;

    const swipeRecord = {
      item_id: item.base_item_id,
      item_name: item.name,
      liked: liked,
      context: { 
        mood_score: Math.random(), 
        health_conscious: Math.random() 
      }
    };
    
    const nextIndex = currentIndex + 1;

    if (nextIndex >= itemsToSwipe.length) {
      // Last swipe, process all and navigate
      const finalSwipes = [...swipedItems, swipeRecord];
      if (phoneNumber && franchiseId) {
        try {
          setIsLoading(true); // Show loader while processing
          await processTinderSwipe(phoneNumber, parseInt(franchiseId, 10), finalSwipes);
          
          // Set customer info in redux so kiosk can fetch recommendations
          dispatch(setCustomerInfo({ 
            phone_number: phoneNumber,
            ml_user_id: `phone_${phoneNumber}`, 
            first_name: '', 
            last_name: '' 
          }));

          router.replace('/main/kiosk');

        } catch (error) {
          console.error("Error processing swipes:", error);
          Alert.alert("Error", "Could not save your preferences. Please try again.");
          // Still navigate back but maybe without setting info
          router.replace('/main/kiosk');
        }
      }
    } else {
      // Not the last swipe, just record and move to next
      setSwipedItems(prev => [...prev, swipeRecord]);
      setCurrentIndex(nextIndex);
      x.value = 0; // Reset position for next card
      y.value = 0;
    }
  };

  const onHandlerStateChange = (event: any) => {
    if (event.nativeEvent.oldState === State.ACTIVE) {
      if (Math.abs(x.value) > SWIPE_THRESHOLD) {
        runOnJS(handleSwipeComplete)(x.value > 0);
      } else {
        x.value = withSpring(0);
        y.value = withSpring(0);
      }
    }
  };

  const animatedStyle = useAnimatedStyle(() => {
    const rotate = interpolate(x.value, [-SCREEN_WIDTH, SCREEN_WIDTH], [-30, 30], Extrapolate.CLAMP);
    return {
      transform: [
        { translateX: x.value },
        { translateY: y.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeOpacityStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(x.value, [0, SWIPE_THRESHOLD], [0, 1], Extrapolate.CLAMP),
    };
  });

  const nopeOpacityStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(x.value, [-SWIPE_THRESHOLD, 0], [1, 0], Extrapolate.CLAMP),
    };
  });

  const renderCurrentCard = () => {
    if (isLoading) {
      return <ActivityIndicator size="large" color="#fff" />;
    }
    if (currentIndex >= itemsToSwipe.length) {
      return <Text style={styles.doneText}>Thank you!</Text>;
    }

    const item = itemsToSwipe[currentIndex];
    const primaryVariant = item.variants?.[0];
    const imageUrl = primaryVariant?.image?.[0] || `https://via.placeholder.com/600x400.png?text=${encodeURIComponent(item.name)}`;

    return (
      <PanGestureHandler onGestureEvent={onGestureEvent} onHandlerStateChange={onHandlerStateChange}>
        <Animated.View style={[styles.card, animatedStyle]}>
          <Image source={{ uri: imageUrl }} style={styles.image} />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.8)']}
            style={styles.gradient}
          />
          <View style={styles.cardFooter}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.cardPrice}>${primaryVariant?.price?.toFixed(2) || 'N/A'}</Text>
          </View>
          <Animated.View style={[styles.overlay, styles.likeOverlay, likeOpacityStyle]}>
            <Text style={styles.overlayText}>LIKE</Text>
          </Animated.View>
          <Animated.View style={[styles.overlay, styles.nopeOverlay, nopeOpacityStyle]}>
            <Text style={styles.overlayText}>NOPE</Text>
          </Animated.View>
        </Animated.View>
      </PanGestureHandler>
    );
  };
  
  return (
    <LinearGradient colors={['#8A2BE2', '#4B0082']} style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="flame" size={32} color="white" />
        <Text style={styles.headerText}>Help us learn your taste</Text>
      </View>
      <View style={styles.deckContainer}>
        {renderCurrentCard()}
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerText}>Swipe right if you like it, left if you don't</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    position: 'absolute',
    top: 60,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  deckContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 1.2,
    borderRadius: 20,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
    justifyContent: 'flex-end',
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
  },
  cardFooter: {
    padding: 20,
  },
  cardTitle: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  cardPrice: {
    color: 'white',
    fontSize: 20,
  },
  overlay: {
    position: 'absolute',
    top: '40%',
    padding: 20,
    borderRadius: 15,
    borderWidth: 4,
  },
  likeOverlay: {
    left: 20,
    borderColor: '#4CAF50',
    transform: [{ rotate: '-15deg' }],
  },
  nopeOverlay: {
    right: 20,
    borderColor: '#F44336',
    transform: [{ rotate: '15deg' }],
  },
  overlayText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  doneText: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },
  footer: {
    position: 'absolute',
    bottom: 40,
  },
  footerText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
  },
}); 