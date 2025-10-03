import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, AccessibilityInfo, Dimensions, Alert } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withSequence, FadeInDown, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// pricing configuration for base item and all add-ons
const PRICING = {
  base: 2.12,
  proteins: { Steak: 1.50, Chicken: 1.00, Carnitas: 1.25, 'Al Pastor': 1.25, Barbacoa: 1.50, Chorizo: 1.25, Fish: 1.75, Shrimp: 2.00, Lengua: 1.75, Birria: 1.75, 'Pollo Asado': 1.00, 'Carne Molida': 1.00 },
  toppings: { Guacamole: 0.75, 'Sour Cream': 0.50, Cheese: 0.50, 'Cotija Cheese': 0.75, 'Queso Fresco': 0.75, 'Pico de Gallo': 0.25, 'Salsa Verde': 0.00, 'Salsa Roja': 0.00, Onions: 0.00, Cilantro: 0.00, Lime: 0.00, Lettuce: 0.00, Tomatoes: 0.00, 'Jalapeños': 0.25, 'Pickled Onions': 0.25, Radishes: 0.00, Cabbage: 0.00, 'Chipotle Sauce': 0.25 },
  misc: { 'Extra Tortilla': 0.25, Rice: 0.50, Beans: 0.50, Chips: 1.00, 'Hot Sauce': 0.00, 'Mild Sauce': 0.00, 'Habanero Sauce': 0.25, 'Lime Wedges': 0.00, 'Pickled Carrots': 0.25, 'Grilled Onions': 0.50, 'Grilled Peppers': 0.50, 'Avocado Slices': 0.75 }
};

interface SelectionCardProps {
  label: string;
  selectionLevel: number;
  onPress: () => void;
  index: number;
  price?: number;
}

// reusable card component for ingredient selection with animated feedback
const SelectionCard: React.FC<SelectionCardProps> = ({ label, selectionLevel, onPress, index, price = 0 }) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // handle press with haptic feedback and scale animation
  const handlePress = () => {
    Haptics.impactAsync(selectionLevel > 0 ? Haptics.ImpactFeedbackStyle.Soft : Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSequence(withSpring(0.97, { damping: 10, stiffness: 400 }), withSpring(1.02, { damping: 10, stiffness: 400 }), withSpring(1, { damping: 8, stiffness: 300 }));
    onPress();
  };

  // get color for each level indicator (1x, 2x, 3x)
  const getLevelColor = (level: number) => {
    const colors = ['#60a5fa', '#3b82f6', '#2563eb'];
    return colors[level - 1];
  };

  // selected state: show purple gradient with level indicators (1x, 2x, 3x)
  if (selectionLevel > 0) {
    return (
      <Animated.View entering={FadeInDown.delay(index * 20).springify()} style={{ marginBottom: 12 }}>
        <AnimatedTouchable onPress={handlePress} activeOpacity={1} accessibilityRole="button" accessibilityLabel={`${label}, level ${selectionLevel}`} accessibilityHint={`Double tap to change level`} accessibilityState={{ selected: true }} style={[animatedStyle]}>
          <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, borderWidth: 2, borderColor: 'rgba(139, 92, 246, 0.5)', shadowColor: '#8b5cf6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 12, paddingHorizontal: 24, paddingVertical: 18 }}>
            <LinearGradient colors={['rgba(255,255,255,0.3)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '600', marginBottom: 4 }}>{label}</Text>
                {price > 0 && (
                  <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500' }}>+${price.toFixed(2)}</Text>
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[1, 2, 3].map((level) => (
                  <Animated.View key={level} entering={ZoomIn.delay(level * 50)}>
                    <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: level <= selectionLevel ? getLevelColor(level) : 'rgba(148, 163, 184, 0.3)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#ffffff', shadowColor: level <= selectionLevel ? getLevelColor(level) : '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: level <= selectionLevel ? 0.4 : 0.1, shadowRadius: 2 }}>
                      <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: 'bold' }}>✓</Text>
                    </View>
                  </Animated.View>
                ))}
              </View>
            </View>
          </LinearGradient>
        </AnimatedTouchable>
      </Animated.View>
    );
  }

  // unselected state: show white card with plus icon
  return (
    <Animated.View entering={FadeInDown.delay(index * 20).springify()} style={{ marginBottom: 12 }}>
      <AnimatedTouchable onPress={handlePress} activeOpacity={1} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={`Double tap to add ${label}`} accessibilityState={{ selected: false }} style={[animatedStyle]}>
        <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 8, paddingHorizontal: 24, paddingVertical: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#334155', fontSize: 18, fontWeight: '600', marginBottom: 4 }}>{label}</Text>
              {price > 0 && (
                <Text style={{ color: '#64748b', fontSize: 14, fontWeight: '500' }}>+${price.toFixed(2)}</Text>
              )}
            </View>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#64748b', fontSize: 18, fontWeight: 'bold' }}>+</Text>
            </View>
          </View>
        </LinearGradient>
      </AnimatedTouchable>
    </Animated.View>
  );
};

// carousel version of build-your-own with horizontal swipe between sections
export default function BuildYourOwnItemCarousel() {
  // state for ingredient selections (each ingredient can be 0-3x)
  const [quantity, setQuantity] = useState(1);
  const [toppingLevels, setToppingLevels] = useState<Record<string, number>>({});
  const [proteinLevels, setProteinLevels] = useState<Record<string, number>>({});
  const [miscLevels, setMiscLevels] = useState<Record<string, number>>({});
  const [currentPage, setCurrentPage] = useState(0);

  const scrollRef = useRef<ScrollView>(null);

  const [totalPrice, setTotalPrice] = useState(2.12);

  // available ingredients for each section
  const toppings = ['Onions', 'Cilantro', 'Lime', 'Salsa Verde', 'Salsa Roja', 'Pico de Gallo', 'Guacamole', 'Sour Cream', 'Cheese', 'Lettuce', 'Tomatoes', 'Jalapeños', 'Pickled Onions', 'Radishes', 'Cotija Cheese', 'Queso Fresco', 'Cabbage', 'Chipotle Sauce'];
  const proteins = ['Steak', 'Chicken', 'Carnitas', 'Al Pastor', 'Barbacoa', 'Chorizo', 'Fish', 'Shrimp', 'Lengua', 'Birria', 'Pollo Asado', 'Carne Molida'];
  const miscellaneous = ['Extra Tortilla', 'Rice', 'Beans', 'Chips', 'Hot Sauce', 'Mild Sauce', 'Habanero Sauce', 'Lime Wedges', 'Pickled Carrots', 'Grilled Onions', 'Grilled Peppers', 'Avocado Slices'];

  // calculate total price based on all selections and quantity
  const calculateTotal = () => {
    let total = PRICING.base * quantity;
    Object.entries(proteinLevels).forEach(([p, level]) => total += (PRICING.proteins[p as keyof typeof PRICING.proteins] || 0) * level * quantity);
    Object.entries(toppingLevels).forEach(([t, level]) => total += (PRICING.toppings[t as keyof typeof PRICING.toppings] || 0) * level * quantity);
    Object.entries(miscLevels).forEach(([m, level]) => total += (PRICING.misc[m as keyof typeof PRICING.misc] || 0) * level * quantity);
    return total;
  };

  // recalculate price when selections change, announce for accessibility
  useEffect(() => {
    const newTotal = calculateTotal();
    setTotalPrice(newTotal);

    const totalSelections = Object.keys(toppingLevels).length + Object.keys(proteinLevels).length + Object.keys(miscLevels).length;
    AccessibilityInfo.announceForAccessibility(`${totalSelections} items selected. Total: $${newTotal.toFixed(2)}`);
  }, [toppingLevels, proteinLevels, miscLevels, quantity]);

  // helper to calculate extra cost for a specific category
  const calculateCategoryExtra = (levels: Record<string, number>, pricing: Record<string, number>) => {
    let total = 0;
    Object.entries(levels).forEach(([item, level]) => {
      total += (pricing[item as keyof typeof pricing] || 0) * level * quantity;
    });
    return total;
  };

  const toppingsExtra = calculateCategoryExtra(toppingLevels, PRICING.toppings);
  const proteinsExtra = calculateCategoryExtra(proteinLevels, PRICING.proteins);
  const miscExtra = calculateCategoryExtra(miscLevels, PRICING.misc);

  // calculate progress: requires at least 1 selection in each of 3 sections
  const hasProtein = Object.keys(proteinLevels).length > 0;
  const hasTopping = Object.keys(toppingLevels).length > 0;
  const hasMisc = Object.keys(miscLevels).length > 0;
  const completedSections = (hasProtein ? 1 : 0) + (hasTopping ? 1 : 0) + (hasMisc ? 1 : 0);
  const progress = (completedSections / 3) * 100;
  const isComplete = completedSections === 3;

  // toggle topping level: 0 -> 1x -> 2x -> 3x -> 0
  const toggleTopping = (topping: string) => {
    setToppingLevels(prev => {
      const currentLevel = prev[topping] || 0;
      const newLevel = currentLevel >= 3 ? 0 : currentLevel + 1;
      if (newLevel === 0) {
        const { [topping]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [topping]: newLevel };
    });
  };

  // toggle protein level: 0 -> 1x -> 2x -> 3x -> 0
  const toggleProtein = (protein: string) => {
    setProteinLevels(prev => {
      const currentLevel = prev[protein] || 0;
      const newLevel = currentLevel >= 3 ? 0 : currentLevel + 1;
      if (newLevel === 0) {
        const { [protein]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [protein]: newLevel };
    });
  };

  // toggle misc level: 0 -> 1x -> 2x -> 3x -> 0
  const toggleMisc = (misc: string) => {
    setMiscLevels(prev => {
      const currentLevel = prev[misc] || 0;
      const newLevel = currentLevel >= 3 ? 0 : currentLevel + 1;
      if (newLevel === 0) {
        const { [misc]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [misc]: newLevel };
    });
  };

  // handle quantity increase/decrease with haptic feedback
  const handleQuantityChange = (increment: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setQuantity(prev => increment ? prev + 1 : Math.max(1, prev - 1));
  };

  // add completed item to cart (placeholder for future zustand integration)
  const handleAddToCart = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // log the order details for debugging
    console.log('Adding to cart:', {
      quantity,
      proteins: proteinLevels,
      toppings: toppingLevels,
      misc: miscLevels,
      totalPrice: totalPrice.toFixed(2)
    });

    // show confirmation alert (for testing)
    Alert.alert(
      'Added to Cart!',
      `Successfully added ${quantity} item(s) to cart.\nTotal: $${totalPrice.toFixed(2)}`,
      [{ text: 'OK', style: 'default' }]
    );

    // TODO: integrate with cart state management (zustand store)
  };

  // smart navigation: go to next uncompleted section or add to cart when done
  const goToNextIncompleteSection = () => {
    let nextPage = currentPage;

    // find next incomplete section based on current page and completion state
    if (currentPage === 0 && !hasProtein) {
      // stay on proteins until user selects one
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    } else if (currentPage === 0 && hasProtein && !hasTopping) {
      nextPage = 1; // go to toppings
    } else if (currentPage === 1 && !hasTopping) {
      // stay on toppings until user selects one
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    } else if (currentPage === 1 && hasTopping && !hasMisc) {
      nextPage = 2; // go to misc
    } else if (currentPage === 2 && !hasMisc) {
      // stay on misc until user selects one
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    } else if (isComplete) {
      // all sections complete, add to cart
      handleAddToCart();
      return;
    } else {
      // default: just go to next page
      nextPage = currentPage + 1;
    }

    // scroll to next page
    if (nextPage <= 2) {
      scrollRef.current?.scrollTo({ x: SCREEN_WIDTH * nextPage, animated: true });
      setCurrentPage(nextPage);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  // navigate to previous page in carousel
  const goToPrevPage = () => {
    if (currentPage > 0) {
      const prevPage = currentPage - 1;
      scrollRef.current?.scrollTo({ x: SCREEN_WIDTH * prevPage, animated: true });
      setCurrentPage(prevPage);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  // track manual scroll position to update current page
  const onScroll = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const page = Math.round(offsetX / SCREEN_WIDTH);
    if (page !== currentPage) {
      setCurrentPage(page);
    }
  };

  // determine dynamic button text based on current page and completion state
  const getButtonText = () => {
    if (isComplete) return 'Add to Cart';
    if (currentPage === 0 && !hasProtein) return 'Select a Protein';
    if (currentPage === 0 && hasProtein) return 'Next: Toppings';
    if (currentPage === 1 && !hasTopping) return 'Select a Topping';
    if (currentPage === 1 && hasTopping) return 'Next: Extras';
    if (currentPage === 2 && !hasMisc) return 'Select an Extra';
    return 'Complete Order';
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar barStyle="dark-content" />

      {/* main container with layered depth effect */}
      <View style={{ flex: 1, width: '100%' }}>
        {/* depth layer 1: orange tint */}
        <View style={{ position: 'absolute', top: 32, left: 0, right: 0, bottom: -32, backgroundColor: 'rgba(251, 146, 60, 0.15)', borderRadius: 32, transform: [{ translateY: 32 }] }} />
        {/* depth layer 2: white overlay */}
        <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(255, 255, 255, 0.6)', borderRadius: 32, transform: [{ translateY: 16 }] }} />

        {/* main content card */}
        <View style={{ flex: 1, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.8)', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 24, backgroundColor: '#fffbf0' }}>

          {/* header: back button, title, quantity selector */}
          <View style={{ position: 'relative', padding: 24, paddingBottom: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" activeOpacity={0.7} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(10px)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 }}>
              <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.1)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
              <Text style={{ color: '#334155', fontSize: 20, fontWeight: 'bold' }}>←</Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1e293b', flex: 1, marginLeft: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Build Your Own</Text>

            <LinearGradient colors={['#f1f5f9', '#e2e8f0']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 6, borderWidth: 1, borderColor: 'rgba(203, 213, 225, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 8 }}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Decrease quantity" onPress={() => handleQuantityChange(false)} activeOpacity={0.7}>
                <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 4 }}>
                  <Text style={{ color: '#334155', fontSize: 18, fontWeight: 'bold' }}>−</Text>
                </LinearGradient>
              </TouchableOpacity>
              <Text accessibilityLabel={`Quantity: ${quantity}`} style={{ width: 32, textAlign: 'center', fontWeight: 'bold', color: '#1e293b', fontSize: 18 }}>{quantity}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Increase quantity" onPress={() => handleQuantityChange(true)} activeOpacity={0.7}>
                <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 4 }}>
                  <Text style={{ color: '#334155', fontSize: 18, fontWeight: 'bold' }}>+</Text>
                </LinearGradient>
              </TouchableOpacity>
            </LinearGradient>
          </View>

          {/* sleek progress bar showing completion state */}
          <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>
            <View style={{ height: 6, backgroundColor: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
              <Animated.View style={{ height: '100%', width: `${progress}%`, backgroundColor: isComplete ? '#10b981' : '#8b5cf6', borderRadius: 3 }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={{ fontSize: 11, color: hasProtein ? '#10b981' : '#94a3b8', fontWeight: '600' }}>Protein</Text>
              <Text style={{ fontSize: 11, color: hasTopping ? '#10b981' : '#94a3b8', fontWeight: '600' }}>Toppings</Text>
              <Text style={{ fontSize: 11, color: hasMisc ? '#10b981' : '#94a3b8', fontWeight: '600' }}>Extras</Text>
            </View>
          </View>

          {/* page indicator dots */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, paddingBottom: 16 }}>
            {[0, 1, 2].map((page) => (
              <View
                key={page}
                style={{
                  width: currentPage === page ? 24 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: currentPage === page ? '#8b5cf6' : '#e2e8f0',
                }}
              />
            ))}
          </View>

          {/* horizontal carousel with 3 pages: proteins, toppings, extras */}
          <View style={{ flex: 1 }}>
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              style={{ flex: 1 }}
            >
              {/* page 1: protein selection */}
              <ScrollView
                style={{ width: SCREEN_WIDTH, paddingHorizontal: 24 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 120 }}
              >
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Choose Your Protein</Text>
                {proteins.map((protein, index) => (
                  <SelectionCard
                    key={protein}
                    label={protein}
                    selectionLevel={proteinLevels[protein] || 0}
                    onPress={() => toggleProtein(protein)}
                    index={index}
                    price={PRICING.proteins[protein as keyof typeof PRICING.proteins]}
                  />
                ))}
              </ScrollView>

              {/* page 2: topping selection */}
              <ScrollView
                style={{ width: SCREEN_WIDTH, paddingHorizontal: 24 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 120 }}
              >
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Choose Your Toppings</Text>
                {toppings.map((topping, index) => (
                  <SelectionCard
                    key={topping}
                    label={topping}
                    selectionLevel={toppingLevels[topping] || 0}
                    onPress={() => toggleTopping(topping)}
                    index={index}
                    price={PRICING.toppings[topping as keyof typeof PRICING.toppings]}
                  />
                ))}
              </ScrollView>

              {/* page 3: extras selection */}
              <ScrollView
                style={{ width: SCREEN_WIDTH, paddingHorizontal: 24 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 120 }}
              >
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Add Extras</Text>
                {miscellaneous.map((misc, index) => (
                  <SelectionCard
                    key={misc}
                    label={misc}
                    selectionLevel={miscLevels[misc] || 0}
                    onPress={() => toggleMisc(misc)}
                    index={index}
                    price={PRICING.misc[misc as keyof typeof PRICING.misc]}
                  />
                ))}
              </ScrollView>
            </ScrollView>
          </View>

          {/* floating bottom button: navigates to next section or adds to cart */}
          <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32, paddingTop: 16 }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={getButtonText()}
              activeOpacity={0.8}
              onPress={goToNextIncompleteSection}
            >
              <LinearGradient
                colors={isComplete ? ['#10b981', '#059669', '#047857'] : ['#8b5cf6', '#7c3aed', '#6d28d9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: '100%', borderRadius: 16, borderWidth: 2, borderColor: isComplete ? 'rgba(52, 211, 153, 0.5)' : 'rgba(167, 139, 250, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 }}
              >
                <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6 }}>
                      <Text style={{ color: '#ffffff', fontSize: 24 }}>{isComplete ? '🛒' : '→'}</Text>
                    </View>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                      {getButtonText()}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>${totalPrice.toFixed(2)}</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}
