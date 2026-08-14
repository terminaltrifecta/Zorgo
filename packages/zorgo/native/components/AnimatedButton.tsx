import React, { useEffect, useMemo } from "react";
import { StyleSheet, Text, ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { View } from "react-native";
export interface AnimatedButtonProps {
    children?: React.ReactNode;
    onPress?: () => void;
    onPressIn?: () => void;
    className?: string;
    style?: ViewStyle;
    /** Visual styles (backgroundColor, border, etc.) applied to the inner
     *  animated view so they respect the className border-radius. */
    innerStyle?: ViewStyle;
    toggled?: boolean;
    text?: string;
    /** When true, blocks all gestures and dims the button to 40% opacity. */
    disabled?: boolean;
}

const PRESSED_BG = "rgb(147, 51, 234)";
const TOGGLED_SCALE = 0.97;
const PRESS_SCALE = 0.94;

// ponytail: a fast tap still cuts the press short; if it needs to always bottom
// out, latch the press until PRESS_MS elapses before allowing the release.
const PRESS_MS = 80;
const RELEASE_MS = 120;

export default function AnimatedButton({
    children,
    onPress,
    onPressIn,
    className,
    style,
    innerStyle,
    toggled = false,
    text,
    disabled = false,
}: AnimatedButtonProps) {
    const scale = useSharedValue(toggled ? TOGGLED_SCALE : 1);
    const isToggled = useSharedValue(toggled);
    const isDisabled = useSharedValue(disabled);

    useEffect(() => {
        isToggled.value = toggled;
        scale.value = withTiming(toggled ? TOGGLED_SCALE : 1, {
            duration: RELEASE_MS,
        });
    }, [toggled]);

    useEffect(() => {
        isDisabled.value = disabled;
    }, [disabled]);

    // Visual feedback (the scale worklet) runs on the UI thread for an
    // instant press response; we only hop to the JS thread for the user's
    // onPress / onPressIn callbacks via runOnJS. Do NOT set .runOnJS(true) on
    // the whole gesture — that forces the animation worklets onto the JS thread
    // too, which makes the press feel laggy on low-end devices.
    const tap = Gesture.Tap()
        .enabled(!disabled)
        .onBegin(() => {
            "worklet";
            scale.value = withTiming(PRESS_SCALE, { duration: PRESS_MS });
            if (onPressIn) runOnJS(onPressIn)();
        })
        .onFinalize(() => {
            "worklet";
            scale.value = withTiming(isToggled.value ? TOGGLED_SCALE : 1, {
                duration: RELEASE_MS,
            });
        })
        .onEnd(() => {
            "worklet";
            if (onPress) runOnJS(onPress)();
        });

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: isDisabled.value ? 0.4 : 1,
    }));

    // NativeWind className on Reanimated's Animated.View often does not drive layout
    // the same as on View; when the outer shell uses flex:1 (e.g. menu grid tiles),
    // the inner surface must fill it or siblings overlap.
    const flatOuter = useMemo(
        () => StyleSheet.flatten(style) as ViewStyle | undefined,
        [style],
    );
    const innerLayoutFill: ViewStyle | undefined =
        flatOuter?.flex === 1
            ? {
                  flex: 1,
                  flexBasis: 0,
                  alignSelf: "stretch"
              }
            : undefined;

    return (
        <GestureDetector gesture={tap}>
            {/* Outer view: layout only — flex, maxHeight, margin, etc. */}
            <View style={style}>
                {/* Inner view: visual styling + animation */}
                <Animated.View
                    className={className}
                    style={[animatedStyle, innerLayoutFill, innerStyle]}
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
