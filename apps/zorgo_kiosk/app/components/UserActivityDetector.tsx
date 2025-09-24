import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Dimensions, PanResponder, GestureResponderEvent, PanResponderGestureState } from 'react-native';
import { InactivityManager } from '../lib/InactivityManager';

interface UserActivityDetectorProps {
  children: React.ReactNode;
  enabled?: boolean;
  debugMode?: boolean;
}

/**
 * Comprehensive user activity detector that uses multiple strategies
 * to detect user interactions across the entire app
 */
export const UserActivityDetector: React.FC<UserActivityDetectorProps> = ({
  children,
  enabled = true,
  debugMode = false
}) => {
  const lastActivityTime = useRef<number>(Date.now());
  const screenDimensions = Dimensions.get('window');

  const emitUserActivity = (source: string = 'touch') => {
    if (!enabled) return;

    const now = Date.now();
    // Throttle events to avoid spam (max once per 100ms)
    if (now - lastActivityTime.current < 100) return;

    lastActivityTime.current = now;

    if (debugMode) {
      console.log(`[UserActivityDetector] Activity detected from: ${source}`);
    }

    InactivityManager.emitUserInteraction();
  };

  // PanResponder for comprehensive touch detection
  const panResponder = useRef(
    PanResponder.create({
      // Intercept all touches but don't prevent child components from handling them
      onStartShouldSetPanResponder: (evt: GestureResponderEvent, gestureState: PanResponderGestureState) => {
        emitUserActivity('pan-start');
        return false; // Don't consume the touch, let children handle it
      },

      onMoveShouldSetPanResponder: (evt: GestureResponderEvent, gestureState: PanResponderGestureState) => {
        emitUserActivity('pan-move');
        return false; // Don't consume the touch, let children handle it
      },

      onStartShouldSetPanResponderCapture: () => false, // Never capture
      onMoveShouldSetPanResponderCapture: () => false, // Never capture

      // These shouldn't be called since we return false above, but just in case
      onPanResponderGrant: () => emitUserActivity('pan-grant'),
      onPanResponderMove: () => emitUserActivity('pan-move-active'),
      onPanResponderRelease: () => emitUserActivity('pan-release'),
      onPanResponderTerminate: () => emitUserActivity('pan-terminate'),
      onPanResponderTerminationRequest: () => true,
    })
  ).current;

  // Set up global event listeners for additional activity detection
  useEffect(() => {
    if (!enabled) return;

    const activityEventTypes = [
      'USER_INTERACTION', // Our custom event
      'scroll', // Scroll events (though these might not work in React Native)
      'focus', // Focus events
      'blur', // Blur events
    ];

    const handleGlobalActivity = (eventType: string) => {
      emitUserActivity(`global-${eventType}`);
    };

    // Note: React Native doesn't have traditional DOM events,
    // so we primarily rely on the USER_INTERACTION event
    // that components should emit manually

    return () => {
      // Cleanup would go here if we had listeners to remove
    };
  }, [enabled]);

  // Alternative approach: Use onLayout and other View events
  const handleLayoutChange = () => {
    emitUserActivity('layout-change');
  };

  const handleResponderGrant = () => {
    emitUserActivity('responder-grant');
  };

  const handleResponderMove = () => {
    emitUserActivity('responder-move');
  };

  const handleResponderRelease = () => {
    emitUserActivity('responder-release');
  };

  if (!enabled) {
    return <View style={styles.container}>{children}</View>;
  }

  return (
    <View
      style={[styles.container, { minHeight: screenDimensions.height }]}
      {...panResponder.panHandlers}
      onLayout={handleLayoutChange}
      onResponderGrant={handleResponderGrant}
      onResponderMove={handleResponderMove}
      onResponderRelease={handleResponderRelease}
      onStartShouldSetResponder={() => {
        emitUserActivity('responder-start');
        return false; // Don't consume
      }}
      onMoveShouldSetResponder={() => {
        emitUserActivity('responder-move-should-set');
        return false; // Don't consume
      }}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default UserActivityDetector;