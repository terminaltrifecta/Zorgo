import React from 'react';
import { View, Text, TouchableOpacity, StatusBar, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

// navigation hub for testing different kiosk page variations
export default function Home() {
  const router = useRouter();

  // navigate to a route with haptic feedback
  const handleNavigation = (route: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(route);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Text style={{ fontSize: 32, fontWeight: 'bold', color: '#1e293b', marginBottom: 48, textAlign: 'center' }}>
          Test Pages
        </Text>

        <View style={{ width: '100%', maxWidth: 400, gap: 20 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Item Customization Page with Image"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/ItemCustomizationPage')}
          >
            <LinearGradient
              colors={['#8b5cf6', '#7c3aed', '#6d28d9']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(167, 139, 250, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  Item Customization (With Image)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Item Customization Page without Image"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/ItemCustomizationPageImageless')}
          >
            <LinearGradient
              colors={['#10b981', '#059669', '#047857']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(52, 211, 153, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  Item Customization (Imageless)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Build Your Own Item with Progress Bar"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/BuildYourOwnItem')}
          >
            <LinearGradient
              colors={['#f59e0b', '#d97706', '#b45309']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(251, 191, 36, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  Build Your Own (Single Screen)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Build Your Own Item with Carousel"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/BuildYourOwnItemCarousel')}
          >
            <LinearGradient
              colors={['#ef4444', '#dc2626', '#b91c1c']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(248, 113, 113, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  Build Your Own (Carousel)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Error Modals Showcase"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/ErrorModalsShowcase')}
          >
            <LinearGradient
              colors={['#ec4899', '#db2777', '#be185d']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(244, 114, 182, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  Error Modals (Troubleshooting)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="First Time Setup"
            activeOpacity={0.8}
            onPress={() => handleNavigation('/FirstTimeSetup')}
          >
            <LinearGradient
              colors={['#06b6d4', '#0891b2', '#0e7490']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                borderWidth: 2,
                borderColor: 'rgba(34, 211, 238, 0.5)',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
                elevation: 16
              }}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }}
              />
              <View style={{ paddingHorizontal: 24, paddingVertical: 20 }}>
                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.1)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2
                }}>
                  First Time Setup (QR Code)
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
