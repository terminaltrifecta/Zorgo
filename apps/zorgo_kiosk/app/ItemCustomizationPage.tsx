import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, AccessibilityInfo } from 'react-native';
import { Image } from './components/Image';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withSequence, FadeInDown, ZoomIn, ZoomOut, useAnimatedProps, useDerivedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);
const AnimatedText = Animated.createAnimatedComponent(Text);

// pricing configuration for base item and all add-ons
const PRICING = {
  base: 2.12,
  proteins: { Steak: 1.50, Chicken: 1.00, Carnitas: 1.25, 'Al Pastor': 1.25, Barbacoa: 1.50, Chorizo: 1.25, Fish: 1.75, Shrimp: 2.00, Lengua: 1.75, Birria: 1.75, 'Pollo Asado': 1.00, 'Carne Molida': 1.00 },
  toppings: { Guacamole: 0.75, 'Sour Cream': 0.50, Cheese: 0.50, 'Cotija Cheese': 0.75, 'Queso Fresco': 0.75, 'Pico de Gallo': 0.25, 'Salsa Verde': 0.00, 'Salsa Roja': 0.00, Onions: 0.00, Cilantro: 0.00, Lime: 0.00, Lettuce: 0.00, Tomatoes: 0.00, 'Jalapeños': 0.25, 'Pickled Onions': 0.25, Radishes: 0.00, Cabbage: 0.00, 'Chipotle Sauce': 0.25 },
  misc: { 'Extra Tortilla': 0.25, Rice: 0.50, Beans: 0.50, Chips: 1.00, 'Hot Sauce': 0.00, 'Mild Sauce': 0.00, 'Habanero Sauce': 0.25, 'Lime Wedges': 0.00, 'Pickled Carrots': 0.25, 'Grilled Onions': 0.50, 'Grilled Peppers': 0.50, 'Avocado Slices': 0.75 }
};

interface ToppingChipProps {
  label: string;
  selectionLevel: number;
  onPress: () => void;
  index: number;
}

// reusable chip component for ingredient selection with multi-level support (0-3x)
const ToppingChip: React.FC<ToppingChipProps> = ({ label, selectionLevel, onPress, index }) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // handle press with haptic feedback and bounce animation
  const handlePress = () => {
    Haptics.impactAsync(selectionLevel > 0 ? Haptics.ImpactFeedbackStyle.Soft : Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSequence(withSpring(0.95, { damping: 10, stiffness: 400 }), withSpring(1.05, { damping: 10, stiffness: 400 }), withSpring(1, { damping: 8, stiffness: 300 }));
    onPress();
  };

  // get color for each level indicator (1x, 2x, 3x)
  const getLevelColor = (level: number) => {
    const colors = ['#60a5fa', '#3b82f6', '#2563eb'];
    return colors[level - 1];
  };

  // selected state: show purple gradient chip with level indicators
  if (selectionLevel > 0) {
    return (
      <Animated.View entering={FadeInDown.delay(index * 30).springify()} style={{ overflow: 'visible', marginTop: 8 }}>
        <AnimatedTouchable onPress={handlePress} activeOpacity={1} accessibilityRole="button" accessibilityLabel={`${label}, level ${selectionLevel}`} accessibilityHint={`Double tap to change level`} accessibilityState={{ selected: true }} style={[animatedStyle, { position: 'relative', overflow: 'visible' }]}>
          <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginRight: 12, marginBottom: 12, borderWidth: 2, borderColor: 'rgba(139, 92, 246, 0.5)', shadowColor: '#8b5cf6', shadowOffset: { width: 2, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 10, overflow: 'visible' }}>
            <LinearGradient colors={['rgba(255,255,255,0.3)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12 }} />
            <Text style={{ position: 'relative', color: '#ffffff', fontSize: 14, fontWeight: '500' }}>{label}</Text>
          </LinearGradient>
          {/* level indicator dots (1x, 2x, 3x) */}
          <View style={{ position: 'absolute', top: -6, right: 4, zIndex: 10, flexDirection: 'row', gap: 1 }}>
            {[1, 2, 3].map((level) => (
              <Animated.View key={level} entering={ZoomIn.delay(level * 50)}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: level <= selectionLevel ? getLevelColor(level) : 'rgba(148, 163, 184, 0.3)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#ffffff', shadowColor: level <= selectionLevel ? getLevelColor(level) : '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: level <= selectionLevel ? 0.4 : 0.1, shadowRadius: 2 }}>
                  <Text style={{ color: '#ffffff', fontSize: 7, fontWeight: 'bold', lineHeight: 8 }}>✓</Text>
                </View>
              </Animated.View>
            ))}
          </View>
        </AnimatedTouchable>
      </Animated.View>
    );
  }

  // unselected state: show white chip
  return (
    <Animated.View entering={FadeInDown.delay(index * 30).springify()} style={{ marginTop: 8 }}>
      <AnimatedTouchable onPress={handlePress} activeOpacity={1} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={`Double tap to add ${label}`} accessibilityState={{ selected: false }} style={[animatedStyle]}>
        <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginRight: 12, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 2, height: 5 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 8 }}>
          <Text style={{ color: '#334155', fontSize: 14, fontWeight: '500' }}>{label}</Text>
        </LinearGradient>
      </AnimatedTouchable>
    </Animated.View>
  );
};

// item customization page with image header
export default function ItemCustomizer() {
  // state for ingredient selections (each ingredient can be 0-3x)
  const [quantity, setQuantity] = useState(1);
  const [toppingLevels, setToppingLevels] = useState<Record<string, number>>({ Onions: 1 });
  const [proteinLevels, setProteinLevels] = useState<Record<string, number>>({});
  const [miscLevels, setMiscLevels] = useState<Record<string, number>>({});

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

  // add item to cart (placeholder for future integration)
  const handleAddToCart = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // TODO: integrate with cart state management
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
        <View style={{ flex: 1, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.8)', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 24, backgroundColor: '#ffffff' }}>

          {/* header: back button, title, quantity selector */}
          <View style={{ position: 'relative', padding: 24, paddingBottom: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" activeOpacity={0.7} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(10px)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 }}>
              <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.1)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
              <Text style={{ color: '#334155', fontSize: 20, fontWeight: 'bold' }}>←</Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1e293b', flex: 1, marginLeft: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Carne Asada Taco</Text>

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

          {/* scrollable content with image and ingredient sections */}
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            {/* item image with 3d depth effect */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <View style={{ position: 'relative' }}>
                <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(148, 163, 184, 0.3)', borderRadius: 24 }} />
                <View style={{ position: 'absolute', top: 12, left: -4, right: -4, bottom: -12, backgroundColor: 'rgba(0, 0, 0, 0.15)', borderRadius: 24 }} />
                <View style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', borderWidth: 4, borderColor: 'rgba(255, 255, 255, 0.9)', backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 20 }}>
                  <LinearGradient colors={['rgba(255,255,255,0.3)', 'transparent', 'rgba(0,0,0,0.05)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }} pointerEvents="none" />
                  <Image source={require('./assets/images/iStock-960337396-3beef-barbacoa-tacos-e1695391119564.jpg')} style={{ width: '100%', height: 256 }} resizeMode="cover" />
                </View>
              </View>
            </View>

            {/* toppings section */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Your Toppings</Text>
                  {Object.keys(toppingLevels).length > 0 && (
                    <Animated.View entering={ZoomIn} exiting={ZoomOut}>
                      <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>{Object.keys(toppingLevels).length}</Text>
                      </LinearGradient>
                    </Animated.View>
                  )}
                </View>
                {toppingsExtra > 0 && (
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#10b981' }}>+${toppingsExtra.toFixed(2)}</Text>
                )}
              </View>
              <View style={{ borderRadius: 16, padding: 20, paddingTop: 24, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, overflow: 'visible', backgroundColor: '#fffef9' }}>
                <ScrollView showsVerticalScrollIndicator={false} style={{ overflow: 'visible' }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', overflow: 'visible' }}>
                    {toppings.map((topping, index) => <ToppingChip key={topping} label={topping} selectionLevel={toppingLevels[topping] || 0} onPress={() => toggleTopping(topping)} index={index} />)}
                  </View>
                </ScrollView>
              </View>
            </View>

            {/* extra proteins section (optional) */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Extra Proteins</Text>
                  {Object.keys(proteinLevels).length > 0 && (
                    <Animated.View entering={ZoomIn} exiting={ZoomOut}>
                      <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>{Object.keys(proteinLevels).length}</Text>
                      </LinearGradient>
                    </Animated.View>
                  )}
                </View>
                {proteinsExtra > 0 && (
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#10b981' }}>+${proteinsExtra.toFixed(2)}</Text>
                )}
              </View>
              <View style={{ borderRadius: 16, padding: 20, paddingTop: 24, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, overflow: 'visible', backgroundColor: '#fffef9' }}>
                <ScrollView showsVerticalScrollIndicator={false} style={{ overflow: 'visible' }}>
                  {Object.keys(proteinLevels).length === 0 && (
                    <Animated.View entering={FadeInDown} style={{ alignItems: 'center', paddingVertical: 12, opacity: 0.5, marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#94a3b8' }} />
                        <Text style={{ fontSize: 11, color: '#94a3b8', fontWeight: '500', letterSpacing: 0.5 }}>Optional: Add extra protein</Text>
                        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#94a3b8' }} />
                      </View>
                    </Animated.View>
                  )}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', overflow: 'visible' }}>
                    {proteins.map((protein, index) => <ToppingChip key={protein} label={protein} selectionLevel={proteinLevels[protein] || 0} onPress={() => toggleProtein(protein)} index={index} />)}
                  </View>
                </ScrollView>
              </View>
            </View>

            {/* miscellaneous section (sides, sauces, etc) */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Miscellaneous</Text>
                  {Object.keys(miscLevels).length > 0 && (
                    <Animated.View entering={ZoomIn} exiting={ZoomOut}>
                      <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>{Object.keys(miscLevels).length}</Text>
                      </LinearGradient>
                    </Animated.View>
                  )}
                </View>
                {miscExtra > 0 && (
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#10b981' }}>+${miscExtra.toFixed(2)}</Text>
                )}
              </View>
              <View style={{ borderRadius: 16, padding: 20, paddingTop: 24, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, overflow: 'visible', backgroundColor: '#fffef9' }}>
                <ScrollView showsVerticalScrollIndicator={false} style={{ overflow: 'visible' }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', overflow: 'visible' }}>
                    {miscellaneous.map((misc, index) => <ToppingChip key={misc} label={misc} selectionLevel={miscLevels[misc] || 0} onPress={() => toggleMisc(misc)} index={index} />)}
                  </View>
                </ScrollView>
              </View>
            </View>
          </ScrollView>

          {/* floating bottom button: add to cart */}
          <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32 }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Add to cart for $${totalPrice.toFixed(2)}`} activeOpacity={0.8} onPress={handleAddToCart}>
              <LinearGradient colors={['#8b5cf6', '#7c3aed', '#6d28d9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', borderRadius: 16, borderWidth: 2, borderColor: 'rgba(167, 139, 250, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 }}>
                <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6 }}>
                      <Text style={{ color: '#ffffff', fontSize: 24 }}>🛒</Text>
                    </View>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Add to Cart</Text>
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
