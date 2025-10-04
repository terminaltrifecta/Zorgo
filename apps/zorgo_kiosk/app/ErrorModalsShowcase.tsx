import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

// error modal showcase for testing various error states
export default function ErrorModalsShowcase() {
  const router = useRouter();
  const [activeModal, setActiveModal] = useState<string | null>(null);

  // open modal with haptic feedback
  const openModal = (modalType: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveModal(modalType);
  };

  // close modal with haptic feedback
  const closeModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveModal(null);
  };

  // handle retry action
  const handleRetry = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    closeModal();
    // TODO: implement retry logic based on error type
  };

  // error configurations with titles, messages, and button options
  const errorTypes = [
    {
      id: 'bad-tap',
      title: 'Invalid Selection',
      message: 'Please tap clearly on a menu item to continue.',
      isConsumer: true,
      showRetry: false,
      showCancel: true,
    },
    {
      id: 'insufficient-funds',
      title: 'Insufficient Funds',
      message: 'Your card does not have enough funds to complete this purchase. Please use a different payment method.',
      isConsumer: true,
      showRetry: false,
      showCancel: true,
    },
    {
      id: 'no-internet',
      title: 'No Internet Connection',
      message: 'Unable to connect to the internet. Please check your network connection and try again.',
      isConsumer: false,
      errorCode: 'NET_001',
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'no-database',
      title: 'Database Connection Error',
      message: 'Unable to connect to the database. Our team has been notified. Please try again in a few moments.',
      isConsumer: false,
      errorCode: 'DB_001',
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'no-ztech-api',
      title: 'Service Connection Error',
      message: 'Unable to connect to Ztech services. Please try again or contact staff for assistance.',
      isConsumer: false,
      errorCode: 'API_001',
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'no-card-reader',
      title: 'Card Reader Not Found',
      message: 'Cannot detect card reader. Please contact staff for assistance.',
      isConsumer: false,
      errorCode: 'CR_001',
      showRetry: true,
      showCancel: false,
    },
    {
      id: 'card-reader-updating',
      title: 'Card Reader Updating',
      message: 'The card reader is currently updating. This may take a few minutes. Please wait...',
      isConsumer: false,
      errorCode: 'CR_002',
      showRetry: false,
      showCancel: false,
    },
    {
      id: 'card-reader-disconnected',
      title: 'Card Reader Disconnected',
      message: 'The card reader has been disconnected.',
      isConsumer: false,
      errorCode: 'CR_003',
      troubleshooting: [
        'Check that the card reader is plugged in',
        'Ensure the USB cable is securely connected',
        'Try unplugging and reconnecting the device',
        'Contact staff if the problem persists'
      ],
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'payment-declined',
      title: 'Payment Declined',
      message: 'Your payment was declined. Please try a different card or contact your bank.',
      isConsumer: true,
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'timeout-error',
      title: 'Request Timeout',
      message: 'The request took too long to complete. Please try again.',
      isConsumer: false,
      errorCode: 'NET_002',
      showRetry: true,
      showCancel: true,
    },
    {
      id: 'item-unavailable',
      title: 'Item Unavailable',
      message: 'Sorry, this item is currently unavailable. Please select a different item.',
      isConsumer: true,
      showRetry: false,
      showCancel: true,
    },
  ];

  // get current error configuration
  const currentError = errorTypes.find(e => e.id === activeModal);

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar barStyle="dark-content" />

      {/* main container with layered depth effect */}
      <View style={{ flex: 1, width: '100%' }}>
        {/* depth layer 1: light gray tint */}
        <View style={{ position: 'absolute', top: 32, left: 0, right: 0, bottom: -32, backgroundColor: 'rgba(148, 163, 184, 0.15)', borderRadius: 32, transform: [{ translateY: 32 }] }} />
        {/* depth layer 2: white overlay */}
        <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(255, 255, 255, 0.6)', borderRadius: 32, transform: [{ translateY: 16 }] }} />

        {/* main content card */}
        <View style={{ flex: 1, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.8)', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 24, backgroundColor: '#ffffff' }}>

          {/* header: back button and title */}
          <View style={{ position: 'relative', padding: 24, paddingBottom: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.back(); }} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(10px)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 }}>
              <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.1)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16 }} />
              <Text style={{ color: '#334155', fontSize: 20, fontWeight: 'bold' }}>←</Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1e293b', flex: 1, marginLeft: 16, textShadowColor: 'rgba(0,0,0,0.1)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>Error Modals</Text>
          </View>

          {/* scrollable error type buttons */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
            <Text style={{ fontSize: 16, color: '#64748b', marginBottom: 24, lineHeight: 24 }}>
              Tap any error type below to preview the modal. These are the various error states that can occur during kiosk operation.
            </Text>

            {errorTypes.map((error) => (
              <TouchableOpacity
                key={error.id}
                accessibilityRole="button"
                accessibilityLabel={`Show ${error.title} modal`}
                activeOpacity={0.7}
                onPress={() => openModal(error.id)}
                style={{ marginBottom: 16 }}
              >
                <View style={{ backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 2, borderColor: '#e2e8f0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 }}>
                  <View style={{ padding: 20 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 4 }}>
                          {error.title}
                        </Text>
                        <Text style={{ fontSize: 13, color: '#64748b', lineHeight: 18 }}>
                          {error.message.substring(0, 60)}...
                        </Text>
                        {!error.isConsumer && error.errorCode && (
                          <Text style={{ fontSize: 11, color: '#94a3b8', marginTop: 6, fontFamily: 'monospace' }}>
                            Error: {error.errorCode}
                          </Text>
                        )}
                      </View>
                      <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#8b5cf6', alignItems: 'center', justifyContent: 'center', marginLeft: 12 }}>
                        <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: 'bold' }}>→</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {/* error modal overlay */}
      <Modal
        visible={activeModal !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={closeModal}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <TouchableOpacity
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            activeOpacity={1}
            onPress={currentError?.showCancel ? closeModal : undefined}
          />

          {currentError && (
            <View style={{ width: '100%', maxWidth: 600 }}>
              {/* depth layers for modal */}
              <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(148, 163, 184, 0.3)', borderRadius: 24 }} />
              <View style={{ position: 'absolute', top: 12, left: -4, right: -4, bottom: -12, backgroundColor: 'rgba(0, 0, 0, 0.15)', borderRadius: 24 }} />

              {/* modal content */}
              <View style={{ position: 'relative', borderRadius: 24, borderWidth: 4, borderColor: 'rgba(255, 255, 255, 0.9)', backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 20, overflow: 'hidden' }}>

                {/* header bar */}
                <View style={{ backgroundColor: '#8b5cf6', paddingVertical: 24, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
                  <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#ffffff', textAlign: 'center' }}>
                    {currentError.title}
                  </Text>
                </View>

                {/* message content */}
                <View style={{ padding: 32 }}>
                  <Text style={{ fontSize: 17, color: '#334155', textAlign: 'center', lineHeight: 26, marginBottom: currentError.troubleshooting || !currentError.isConsumer ? 24 : 32 }}>
                    {currentError.message}
                  </Text>

                  {/* error code for maintenance errors */}
                  {!currentError.isConsumer && currentError.errorCode && (
                    <View style={{ backgroundColor: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: '#e2e8f0' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#64748b', marginBottom: 8, textAlign: 'center' }}>Error Code</Text>
                      <View style={{ backgroundColor: '#ffffff', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#cbd5e1' }}>
                        <Text style={{ fontSize: 18, fontWeight: '700', color: '#1e293b', textAlign: 'center', fontFamily: 'monospace', letterSpacing: 2 }}>
                          {currentError.errorCode}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 8, textAlign: 'center' }}>
                        Provide this code to support staff
                      </Text>
                    </View>
                  )}

                  {/* troubleshooting steps if available */}
                  {currentError.troubleshooting && (
                    <View style={{ backgroundColor: '#fef3c7', borderRadius: 12, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: '#fbbf24' }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 16 }}>Troubleshooting Steps:</Text>
                      {currentError.troubleshooting.map((step, index) => (
                        <View key={index} style={{ flexDirection: 'row', marginBottom: 10 }}>
                          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fbbf24', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#ffffff' }}>{index + 1}</Text>
                          </View>
                          <Text style={{ fontSize: 14, color: '#334155', flex: 1, lineHeight: 22 }}>{step}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* action buttons */}
                  <View style={{ gap: 12 }}>
                    {currentError.showRetry && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Try again"
                        activeOpacity={0.7}
                        onPress={handleRetry}
                      >
                        <View style={{ backgroundColor: '#8b5cf6', borderRadius: 12, borderWidth: 2, borderColor: '#7c3aed', shadowColor: '#8b5cf6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}>
                          <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#ffffff', textAlign: 'center', paddingVertical: 18 }}>
                            Try Again
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}

                    {currentError.showCancel && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Cancel"
                        activeOpacity={0.7}
                        onPress={closeModal}
                      >
                        <View style={{ backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 2, borderColor: '#e2e8f0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 4 }}>
                          <Text style={{ fontSize: 17, fontWeight: '600', color: '#64748b', textAlign: 'center', paddingVertical: 18 }}>
                            {currentError.showRetry ? 'Cancel' : 'OK'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}
