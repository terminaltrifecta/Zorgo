import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import { InactivityManager } from '../lib/InactivityManager';

interface GlobalTouchHandlerProps {
  children: React.ReactNode;
}

/**
 * Wraps the entire app to detect any touch interactions
 * and automatically reset the inactivity timer using PanResponder
 */
export const GlobalTouchHandler: React.FC<GlobalTouchHandlerProps> = ({ children }) => {
  const panResponder = useRef(
    PanResponder.create({
      // Allow all touches to be handled
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => false, // Don't capture, let children handle
      onMoveShouldSetPanResponderCapture: () => false, // Don't capture, let children handle

      // Handle touch start
      onPanResponderGrant: () => {
        InactivityManager.emitUserInteraction();
      },

      // Handle touch move
      onPanResponderMove: () => {
        InactivityManager.emitUserInteraction();
      },

      // Handle touch end
      onPanResponderRelease: () => {
        InactivityManager.emitUserInteraction();
      },

      // Handle touch cancel
      onPanResponderTerminate: () => {
        InactivityManager.emitUserInteraction();
      },

      // Don't prevent other components from becoming responder
      onPanResponderTerminationRequest: () => true,
    })
  ).current;

  return (
    <View
      style={styles.container}
      {...panResponder.panHandlers}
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

export default GlobalTouchHandler;