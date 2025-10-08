import React from 'react';
import { View, Text, TouchableOpacity, Modal } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface ErrorModalProps {
  visible: boolean;
  title: string;
  message: string;
  errorCode?: string | null;
  troubleshooting?: string[];
  showRetry?: boolean;
  showCancel?: boolean;
  onRetry?: () => void;
  onCancel?: () => void;
}

export default function ErrorModal({
  visible,
  title,
  message,
  errorCode = null,
  troubleshooting,
  showRetry = false,
  showCancel = true,
  onRetry,
  onCancel,
}: ErrorModalProps) {
  const handleRetry = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onRetry?.();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onCancel?.();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={handleCancel}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <TouchableOpacity
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          activeOpacity={1}
          onPress={showCancel ? handleCancel : undefined}
        />

        <View style={{ width: '100%', maxWidth: 600 }}>
          {/* depth layers */}
          <View style={{ position: 'absolute', top: 16, left: 0, right: 0, bottom: -16, backgroundColor: 'rgba(148, 163, 184, 0.3)', borderRadius: 24 }} />
          <View style={{ position: 'absolute', top: 12, left: -4, right: -4, bottom: -12, backgroundColor: 'rgba(0, 0, 0, 0.15)', borderRadius: 24 }} />

          {/* modal content */}
          <View style={{ position: 'relative', borderRadius: 24, borderWidth: 4, borderColor: 'rgba(255, 255, 255, 0.9)', backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 20, overflow: 'hidden' }}>

            {/* header */}
            <View style={{ backgroundColor: '#8b5cf6', paddingVertical: 24, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
              <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#ffffff', textAlign: 'center' }}>
                {title}
              </Text>
            </View>

            {/* message content */}
            <View style={{ padding: 32 }}>
              <Text style={{ fontSize: 17, color: '#334155', textAlign: 'center', lineHeight: 26, marginBottom: troubleshooting || errorCode ? 24 : 32 }}>
                {message}
              </Text>

              {/* error code section */}
              {errorCode && (
                <View style={{ backgroundColor: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: '#e2e8f0' }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#64748b', marginBottom: 8, textAlign: 'center' }}>Error Code</Text>
                  <View style={{ backgroundColor: '#ffffff', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#cbd5e1' }}>
                    <Text style={{ fontSize: 18, fontWeight: '700', color: '#1e293b', textAlign: 'center', fontFamily: 'monospace', letterSpacing: 2 }}>
                      {errorCode}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 8, textAlign: 'center' }}>
                    Provide this code to support staff
                  </Text>
                </View>
              )}

              {/* troubleshooting steps */}
              {troubleshooting && troubleshooting.length > 0 && (
                <View style={{ backgroundColor: '#fef3c7', borderRadius: 12, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: '#fbbf24' }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 16 }}>Troubleshooting Steps:</Text>
                  {troubleshooting.map((step, index) => (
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
                {showRetry && (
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

                {showCancel && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Cancel"
                    activeOpacity={0.7}
                    onPress={handleCancel}
                  >
                    <View style={{ backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 2, borderColor: '#e2e8f0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 4 }}>
                      <Text style={{ fontSize: 17, fontWeight: '600', color: '#64748b', textAlign: 'center', paddingVertical: 18 }}>
                        {showRetry ? 'Cancel' : 'OK'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
