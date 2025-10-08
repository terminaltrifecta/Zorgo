import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import QRCode from 'react-native-qrcode-svg';

// first-time setup page for kiosk configuration via qr code
export default function FirstTimeSetup() {
  const router = useRouter();

  // zorgotech kiosk setup portal url
  const setupPortalUrl = 'https://zorgotech.com/kiosksetup';

  // handle return to sign in
  const handleReturnToSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.back();
    // TODO: navigate to actual sign in page
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar barStyle="dark-content" />

      {/* main container with layered depth effect */}
      <View style={{ flex: 1, width: '100%' }}>
        {/* depth layer 1: purple tint */}
        <View style={{ position: 'absolute', top: 32, left: 0, right: 0, bottom: -32, backgroundColor: 'rgba(139, 92, 246, 0.15)', borderRadius: 32, transform: [{ translateY: 32 }] }} />
        {/* depth layer 2: white overlay */}
        <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(255, 255, 255, 0.6)', borderRadius: 32, transform: [{ translateY: 16 }] }} />

        {/* main content card */}
        <View style={{ flex: 1, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.8)', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 24, backgroundColor: '#ffffff' }}>

          {/* scrollable content */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 40, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>

            {/* header section with logo placeholder */}
            <View style={{ alignItems: 'center', marginBottom: 40 }}>
              {/* logo placeholder */}
              <View style={{ width: 120, height: 120, borderRadius: 24, backgroundColor: '#f1f5f9', borderWidth: 2, borderColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center', marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 }}>
                <Text style={{ fontSize: 12, color: '#94a3b8', fontWeight: '600', textAlign: 'center', paddingHorizontal: 16 }}>LOGO{'\n'}PLACEHOLDER</Text>
              </View>

              <Text style={{ fontSize: 28, fontWeight: 'bold', color: '#1e293b', textAlign: 'center', marginBottom: 8, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                Welcome to Zorgo Kiosk
              </Text>
              <Text style={{ fontSize: 16, color: '#64748b', textAlign: 'center', lineHeight: 24 }}>
                First-Time Setup Required
              </Text>
            </View>

            {/* instructions card */}
            <View style={{ marginBottom: 32 }}>
              <View style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(139, 92, 246, 0.3)' }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1e293b', marginBottom: 12 }}>Setup Instructions</Text>
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row' }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#8b5cf6', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: 'bold' }}>1</Text>
                    </View>
                    <Text style={{ fontSize: 14, color: '#64748b', flex: 1, lineHeight: 20 }}>
                      Scan the QR code below with your mobile device
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#8b5cf6', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: 'bold' }}>2</Text>
                    </View>
                    <Text style={{ fontSize: 14, color: '#64748b', flex: 1, lineHeight: 20 }}>
                      Complete the kiosk configuration on the Zorgotech Setup Portal
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#8b5cf6', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: 'bold' }}>3</Text>
                    </View>
                    <Text style={{ fontSize: 14, color: '#64748b', flex: 1, lineHeight: 20 }}>
                      Return here and sign in with your credentials
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* qr code section */}
            <View style={{ marginBottom: 32 }}>
              {/* depth layers for qr code container */}
              <View style={{ position: 'relative' }}>
                <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(148, 163, 184, 0.3)', borderRadius: 24 }} />
                <View style={{ position: 'absolute', top: 12, left: -4, right: -4, bottom: -12, backgroundColor: 'rgba(0, 0, 0, 0.15)', borderRadius: 24 }} />

                <View style={{ position: 'relative', borderRadius: 24, borderWidth: 4, borderColor: 'rgba(255, 255, 255, 0.9)', backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 20, padding: 32, alignItems: 'center' }}>
                  <LinearGradient colors={['rgba(255,255,255,0.3)', 'transparent', 'rgba(0,0,0,0.05)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 24, zIndex: 10 }} pointerEvents="none" />

                  <Text style={{ fontSize: 16, fontWeight: '600', color: '#1e293b', marginBottom: 20, textAlign: 'center' }}>
                    Scan to Configure Kiosk
                  </Text>

                  <View style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 8 }}>
                    <QRCode
                      value={setupPortalUrl}
                      size={200}
                      backgroundColor="white"
                      color="black"
                    />
                  </View>

                  <Text style={{ fontSize: 13, color: '#94a3b8', marginTop: 16, textAlign: 'center', fontFamily: 'monospace' }}>
                    zorgotech.com/kiosksetup
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* floating bottom button: return to sign in */}
          <View style={{ position: 'relative', paddingHorizontal: 24, paddingBottom: 32, paddingTop: 16 }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Return to sign in"
              activeOpacity={0.8}
              onPress={handleReturnToSignIn}
            >
              <LinearGradient
                colors={['#64748b', '#475569', '#334155']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: '100%', borderRadius: 16, borderWidth: 2, borderColor: 'rgba(148, 163, 184, 0.5)', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 }}
              >
                <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.1)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6, marginRight: 12 }}>
                    <Text style={{ color: '#ffffff', fontSize: 20 }}>←</Text>
                  </View>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>
                    Return to Sign In
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}
