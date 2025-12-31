import { Pressable, StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

export interface AnimatedButtonProps {
    children: React.ReactNode;
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
}

export default function AnimatedButton({ children, onPress, style }: AnimatedButtonProps) {
    const scale = useSharedValue(1);
    const opacity = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],

        opacity: opacity.value,
    }));

    const pressIn = () => {
        scale.value = withSpring(0.9, { damping: 120, stiffness: 900, mass: 0.25, energyThreshold: 6e-9, });
        opacity.value = withSpring(0.85, { damping: 120, stiffness: 900, mass: 4, energyThreshold: 6e-9, });

    };

    const pressOut = () => {
        scale.value = withSpring(1, { damping: 120, stiffness: 900, mass: 1, energyThreshold: 6e-9, });
        opacity.value = withSpring(1, { damping: 120, stiffness: 900, mass: 4, energyThreshold: 6e-9, });
    };

    return (
        <Pressable
            onPressIn={pressIn}
            onPressOut={pressOut}
            onPress={onPress}
            style={{ flex: 1 }}
        >
            <Animated.View style={[animatedStyle, style]}>
                {children}
            </Animated.View>
        </Pressable>
    );
}
