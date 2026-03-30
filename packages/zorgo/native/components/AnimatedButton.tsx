import React, { useEffect } from "react";
import { StyleSheet, Text, ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { View } from "react-native";
export interface AnimatedButtonProps {
    children?: React.ReactNode;
    onPress?: () => void;
    className?: string;
    style?: ViewStyle;
    toggled?: boolean;
    text?: string;
}

const PRESSED_BG = "rgb(147, 51, 234)";
const TOGGLED_SCALE = 0.95;
const PRESS_SCALE = 0.9;

const SPRING_SNAPPY = { damping: 120, stiffness: 900, mass: 0.25 };
const SPRING_RETURN = { damping: 120, stiffness: 900, mass: 0.5 };

export default function AnimatedButton({
    children,
    onPress,
    className,
    style,
    toggled = false,
    text,
}: AnimatedButtonProps) {
    const scale = useSharedValue(toggled ? TOGGLED_SCALE : 1);
    const opacity = useSharedValue(1);
    const isToggled = useSharedValue(toggled);

    useEffect(() => {
        isToggled.value = toggled;
        scale.value = withSpring(toggled ? TOGGLED_SCALE : 1, SPRING_RETURN);
    }, [toggled]);

    const tap = Gesture.Tap()
        .onBegin(() => {
            "worklet";
            scale.value = withSpring(PRESS_SCALE, SPRING_SNAPPY);
            opacity.value = withSpring(0.85, SPRING_SNAPPY);
        })
        .onFinalize(() => {
            "worklet";
            scale.value = withSpring(isToggled.value ? TOGGLED_SCALE : 1, SPRING_RETURN);
            opacity.value = withSpring(1, SPRING_SNAPPY);
        })
        .runOnJS(true) // only for onPress below — worklet bodies above still run on UI thread
        .onEnd(() => {
            onPress?.();
        });

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: opacity.value,
    }));

    const toggledStyle: ViewStyle = toggled
        ? { backgroundColor: PRESSED_BG, shadowOpacity: 0, elevation: 0 }
        : {};

    return (
        <GestureDetector gesture={tap}>
            {/* Outer view: layout only — flex, maxHeight, margin, etc. */}
            <View style={style}>
                {/* Inner view: visual styling + animation */}
                <Animated.View
                    className={className}
                    style={animatedStyle}
                >
                    {children}
                </Animated.View>
            </View>
        </GestureDetector>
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