import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface ToppingChipProps {
  label: string;
  isSelected: boolean;
  onPress: () => void;
}

const ToppingChip: React.FC<ToppingChipProps> = ({
  label,
  isSelected,
  onPress,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withSpring(0.95, { damping: 10, stiffness: 400 }),
      withSpring(1.05, { damping: 10, stiffness: 400 }),
      withSpring(1, { damping: 8, stiffness: 300 })
    );
    onPress();
  };

  if (isSelected) {
    return (
      <AnimatedTouchable onPress={handlePress} activeOpacity={1} style={[animatedStyle, { position: 'relative' }]}>
        <LinearGradient colors={['#8b5cf6', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginRight: 12, marginBottom: 12, borderWidth: 2, borderColor: 'rgba(139, 92, 246, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 8 }}>
          <LinearGradient colors={['rgba(255,255,255,0.3)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12 }} />
          <Text style={{ position: 'relative', color: '#ffffff', fontSize: 14, fontWeight: '500' }}>{label}</Text>
        </LinearGradient>
      </AnimatedTouchable>
    );
  }

  return (
    <AnimatedTouchable onPress={handlePress} activeOpacity={1} style={[animatedStyle]}>
      <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginRight: 12, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 6 }}>
        <Text style={{ color: '#334155', fontSize: 14, fontWeight: '500' }}>{label}</Text>
      </LinearGradient>
    </AnimatedTouchable>
  );
};

export default function TacoCustomizer() {
  const [quantity, setQuantity] = useState(1);
  const [selectedToppings, setSelectedToppings] = useState<string[]>(['Onions']);
  const [selectedProteins, setSelectedProteins] = useState<string[]>([]);
  const [selectedMisc, setSelectedMisc] = useState<string[]>([]);

  const toppings = [
    'Onions', 'Cilantro', 'Lime', 'Salsa Verde', 'Salsa Roja', 'Pico de Gallo',
    'Guacamole', 'Sour Cream', 'Cheese', 'Lettuce', 'Tomatoes', 'Jalapeños',
    'Pickled Onions', 'Radishes', 'Cotija Cheese', 'Queso Fresco', 'Cabbage', 'Chipotle Sauce'
  ];

  const proteins = [
    'Steak', 'Chicken', 'Carnitas', 'Al Pastor', 'Barbacoa', 'Chorizo',
    'Fish', 'Shrimp', 'Lengua', 'Birria', 'Pollo Asado', 'Carne Molida'
  ];

  const miscellaneous = [
    'Extra Tortilla', 'Rice', 'Beans', 'Chips', 'Hot Sauce', 'Mild Sauce',
    'Habanero Sauce', 'Lime Wedges', 'Pickled Carrots', 'Grilled Onions',
    'Grilled Peppers', 'Avocado Slices'
  ];

  const toggleTopping = (topping: string) => {
    setSelectedToppings(prev =>
      prev.includes(topping)
        ? prev.filter(t => t !== topping)
        : [...prev, topping]
    );
  };

  const toggleProtein = (protein: string) => {
    setSelectedProteins(prev =>
      prev.includes(protein)
        ? prev.filter(p => p !== protein)
        : [...prev, protein]
    );
  };

  const toggleMisc = (misc: string) => {
    setSelectedMisc(prev =>
      prev.includes(misc)
        ? prev.filter(m => m !== misc)
        : [...prev, misc]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar barStyle="dark-content" />
      <View style={{ flex: 1, width: '100%' }}>
        {/* Layered shadow effects */}
        <View
          style={{
            position: 'absolute',
            top: 32,
            left: 0,
            right: 0,
            bottom: -32,
            backgroundColor: 'rgba(251, 146, 60, 0.15)',
            borderRadius: 32,
            transform: [{ translateY: 32 }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: 16,
            left: 0,
            right: 0,
            bottom: -16,
            backgroundColor: 'rgba(255, 255, 255, 0.6)',
            borderRadius: 32,
            transform: [{ translateY: 16 }],
          }}
        />

        {/* Main Card */}
        <LinearGradient
          colors={['#ffffff', 'rgba(255, 251, 235, 0.3)', '#ffffff']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            flex: 1,
            borderRadius: 32,
            borderWidth: 2,
            borderColor: 'rgba(255, 255, 255, 0.8)',
            overflow: 'hidden',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.2,
            shadowRadius: 24,
            elevation: 24,
          }}
        >
          {/* Shine overlay */}
          <LinearGradient
            colors={['rgba(255,255,255,0.4)', 'transparent', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 1,
            }}
            pointerEvents="none"
          />

          {/* Header */}
          <View style={{ position: 'relative', padding: 24, paddingBottom: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Back Button */}
            <TouchableOpacity activeOpacity={0.7} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(10px)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 }}>
              <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.1)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
              <Text style={{ color: '#334155', fontSize: 20, fontWeight: 'bold' }}>←</Text>
            </TouchableOpacity>

            {/* Title */}
            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1e293b', flex: 1, marginLeft: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
              Carne Asada Taco
            </Text>

            {/* Quantity Controls */}
            <LinearGradient colors={['#f1f5f9', '#e2e8f0']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 6, borderWidth: 1, borderColor: 'rgba(203, 213, 225, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 8 }}>
              <TouchableOpacity onPress={() => setQuantity(Math.max(1, quantity - 1))} activeOpacity={0.7}>
                <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 4 }}>
                  <Text style={{ color: '#334155', fontSize: 18, fontWeight: 'bold' }}>−</Text>
                </LinearGradient>
              </TouchableOpacity>
              <Text style={{ width: 32, textAlign: 'center', fontWeight: 'bold', color: '#1e293b', fontSize: 18 }}>{quantity}</Text>
              <TouchableOpacity onPress={() => setQuantity(quantity + 1)} activeOpacity={0.7}>
                <LinearGradient colors={['#ffffff', '#f8fafc']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 4 }}>
                  <Text style={{ color: '#334155', fontSize: 18, fontWeight: 'bold' }}>+</Text>
                </LinearGradient>
              </TouchableOpacity>
            </LinearGradient>
          </View>

          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            {/* Food Image - Elevated with plate effect */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <View style={{ position: 'relative' }}>
                {/* Plate shadow - simulated blur with opacity */}
                <View
                  style={{
                    position: 'absolute',
                    top: 16,
                    left: 0,
                    right: 0,
                    bottom: -16,
                    backgroundColor: 'rgba(148, 163, 184, 0.2)',
                    borderRadius: 24,
                  }}
                />

                {/* Image container with 3D lift */}
                <View
                  style={{
                    position: 'relative',
                    borderRadius: 24,
                    overflow: 'hidden',
                    borderWidth: 4,
                    borderColor: 'rgba(255, 255, 255, 0.9)',
                    backgroundColor: '#ffffff',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: 0.25,
                    shadowRadius: 16,
                    elevation: 16,
                  }}
                >
                  <LinearGradient
                    colors={['rgba(255,255,255,0.3)', 'transparent', 'rgba(0,0,0,0.05)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 10,
                    }}
                    pointerEvents="none"
                  />
                  <Image
                    source={require('./assets/images/iStock-960337396-3beef-barbacoa-tacos-e1695391119564.jpg')}
                    style={{ width: '100%', height: 256 }}
                    resizeMode="cover"
                  />
                </View>
              </View>
            </View>

            {/* Toppings Section */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                Your Toppings
              </Text>
              <LinearGradient colors={['#f8fafc', 'rgba(255, 251, 235, 0.5)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, maxHeight: 192 }}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {toppings.map((topping) => (
                      <ToppingChip key={topping} label={topping} isSelected={selectedToppings.includes(topping)} onPress={() => toggleTopping(topping)} />
                    ))}
                  </View>
                </ScrollView>
              </LinearGradient>
            </View>

            {/* Extra Proteins Section */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 24 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                Extra Proteins
              </Text>
              <LinearGradient colors={['#f8fafc', 'rgba(255, 251, 235, 0.5)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, maxHeight: 192 }}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {proteins.map((protein) => (
                      <ToppingChip key={protein} label={protein} isSelected={selectedProteins.includes(protein)} onPress={() => toggleProtein(protein)} />
                    ))}
                  </View>
                </ScrollView>
              </LinearGradient>
            </View>

            {/* Miscellaneous Section */}
            <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                Miscellaneous
              </Text>
              <LinearGradient colors={['#f8fafc', 'rgba(255, 251, 235, 0.5)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(226, 232, 240, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: -1 }, shadowOpacity: 0.08, shadowRadius: 4, maxHeight: 192 }}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {miscellaneous.map((misc) => (
                      <ToppingChip key={misc} label={misc} isSelected={selectedMisc.includes(misc)} onPress={() => toggleMisc(misc)} />
                    ))}
                  </View>
                </ScrollView>
              </LinearGradient>
            </View>
          </ScrollView>

          {/* Add to Cart Button - Hero 3D Button */}
          <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32 }}>
            <TouchableOpacity activeOpacity={0.8}>
              <LinearGradient colors={['#8b5cf6', '#7c3aed', '#6d28d9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', borderRadius: 16, borderWidth: 2, borderColor: 'rgba(167, 139, 250, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 }}>
                <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 20 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6 }}>
                      <Text style={{ color: '#ffffff', fontSize: 22, fontWeight: '300' }}>⛘</Text>
                    </View>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Add to Cart</Text>
                  </View>
                  <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>$2.12</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    </View>
  );
}
