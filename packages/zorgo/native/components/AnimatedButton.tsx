import React, { useEffect, useRef } from "react";
import { Pressable, StyleProp, ViewStyle, Text, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

export interface AnimatedButtonProps {
    children?: React.ReactNode;
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
    /** When true, button stays visually "pressed" (purple, scaled down, no shadow, white text) */
    toggled?: boolean;
    /** Text to display - will be styled white when toggled */
    text?: string;
}

const PRESSED_BG = "rgb(147, 51, 234)";
const TOGGLED_SCALE = 0.95; // Scale when toggled/selected
const PRESS_SCALE = 0.9;    // Scale during press feedback

export default function AnimatedButton({ children, onPress, style, toggled = false, text }: AnimatedButtonProps) {
    const scale = useSharedValue(toggled ? TOGGLED_SCALE : 1);
    const opacity = useSharedValue(1);
    const toggledRef = useRef(toggled);

    // keeping animation in sync with toggled prop
    useEffect(() => {
        toggledRef.current = toggled;
    }, [toggled]);

    useEffect(() => {
        scale.value = withSpring(toggled ? TOGGLED_SCALE : 1, { damping: 120, stiffness: 900, mass: 1 });
    }, [toggled, scale]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: opacity.value,
    }));

    // animate press in, press out

    const pressIn = () => {
        scale.value = withSpring(PRESS_SCALE, { damping: 120, stiffness: 900, mass: 0.25 });
        opacity.value = withSpring(0.85, { damping: 120, stiffness: 900, mass: 4 });
    };

    const pressOut = () => {
        const currentToggled = toggledRef.current;
        const targetScale = currentToggled ? TOGGLED_SCALE : 1;
        scale.value = withSpring(targetScale, { damping: 120, stiffness: 900, mass: 1 });
        opacity.value = withSpring(1, { damping: 120, stiffness: 900, mass: 4 });
    };

    // how to style when toggled?

    const toggledStyle: ViewStyle = toggled
        ? {
            backgroundColor: PRESSED_BG,
            shadowOpacity: 0,
            elevation: 0,
        }
        : {};

    // Split layout-related styles (like flex) onto the outer Pressable so flex rows work correctly.
    // Keep the rest of the styling on the animated inner view so the press animation affects visuals.
    const flattenedStyle = StyleSheet.flatten(style) ?? {};
    const { flex, ...innerStyle } = flattenedStyle;

    // component
    return (
        <Pressable
            onPressIn={pressIn}
            onPressOut={pressOut}
            onPress={onPress}
            className="p-2"
            style={flex !== undefined ? { flex } : undefined}
        >
            <Animated.View style={[styles.inner, animatedStyle, innerStyle, toggledStyle]}>
                {text && (
                    <Text style={[styles.buttonText, toggled && styles.buttonTextToggled]} numberOfLines={2}>
                        {text}
                    </Text>
                )}
                {children}
            </Animated.View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    inner: {
        alignItems: "center",
        justifyContent: "center",
    },
    buttonText: {
        fontSize: 14,
        fontWeight: "700",
        color: "rgb(0, 0, 0)",
        textAlign: "center",
    },
    buttonTextToggled: {
        color: "white",
    },
});

