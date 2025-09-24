import { useCallback, useRef } from 'react';
import { InactivityManager } from '../lib/InactivityManager';

/**
 * Hook to easily emit user interaction events from components
 *
 * Usage:
 * ```tsx
 * const emitInteraction = useUserInteraction();
 *
 * return (
 *   <TouchableOpacity onPress={() => {
 *     emitInteraction();
 *     handlePress();
 *   }}>
 *     <Text>Button</Text>
 *   </TouchableOpacity>
 * );
 * ```
 */
export const useUserInteraction = () => {
  const lastEmitTime = useRef<number>(0);

  const emitInteraction = useCallback((source?: string) => {
    // Throttle to prevent spam (max once per 50ms)
    const now = Date.now();
    if (now - lastEmitTime.current < 50) return;

    lastEmitTime.current = now;
    InactivityManager.emitUserInteraction();
  }, []);

  return emitInteraction;
};

/**
 * Hook that returns handlers for common interaction events
 */
export const useInteractionHandlers = () => {
  const emitInteraction = useUserInteraction();

  return {
    onPress: useCallback(() => emitInteraction('press'), [emitInteraction]),
    onPressIn: useCallback(() => emitInteraction('pressIn'), [emitInteraction]),
    onPressOut: useCallback(() => emitInteraction('pressOut'), [emitInteraction]),
    onLongPress: useCallback(() => emitInteraction('longPress'), [emitInteraction]),
    onScroll: useCallback(() => emitInteraction('scroll'), [emitInteraction]),
    onFocus: useCallback(() => emitInteraction('focus'), [emitInteraction]),
    onBlur: useCallback(() => emitInteraction('blur'), [emitInteraction]),
    onChangeText: useCallback(() => emitInteraction('textChange'), [emitInteraction]),
    onSelectionChange: useCallback(() => emitInteraction('selectionChange'), [emitInteraction]),
  };
};

/**
 * Higher-order component that automatically wraps touchable components
 * to emit user interaction events
 */
export const withUserInteraction = <T extends object>(
  Component: React.ComponentType<T>
) => {
  return (props: T & { onPress?: () => void }) => {
    const emitInteraction = useUserInteraction();

    const handlePress = useCallback(() => {
      emitInteraction('wrapped-component');
      props.onPress?.();
    }, [emitInteraction, props.onPress]);

    return <Component {...props} onPress={handlePress} />;
  };
};

/**
 * Enhanced TouchableOpacity that automatically emits user interactions
 */
import React from 'react';
import { TouchableOpacity, TouchableOpacityProps } from 'react-native';

export const InteractiveTouchableOpacity: React.FC<TouchableOpacityProps> = (props) => {
  const emitInteraction = useUserInteraction();

  const handlePress = useCallback(() => {
    emitInteraction('touchable-opacity');
    props.onPress?.();
  }, [emitInteraction, props.onPress]);

  const handlePressIn = useCallback(() => {
    emitInteraction('touchable-opacity-in');
    props.onPressIn?.();
  }, [emitInteraction, props.onPressIn]);

  const handlePressOut = useCallback(() => {
    emitInteraction('touchable-opacity-out');
    props.onPressOut?.();
  }, [emitInteraction, props.onPressOut]);

  const handleLongPress = useCallback(() => {
    emitInteraction('touchable-opacity-long');
    props.onLongPress?.();
  }, [emitInteraction, props.onLongPress]);

  return (
    <TouchableOpacity
      {...props}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLongPress={handleLongPress}
    />
  );
};