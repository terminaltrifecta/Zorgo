import React, { useEffect } from "react";
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";
import { Image } from "@zorgo/native/components/Image";


interface PulsingIconProps {
    src: any
    size: number
}

const PulsingIcon = (props: PulsingIconProps) => {
    const scale = useSharedValue(1);

    useEffect(() => {
        scale.value = withRepeat(
            withTiming(1.5, {
                duration: 800,
                easing: Easing.inOut(Easing.sin),
            }),
            -1,
            true
        );

        return () => {
            cancelAnimation(scale);
        };
    }, [scale]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: scale.value }],
        };
    });

    return (
        <Animated.View
            style={[
                {
                    width: props.size,
                    height: props.size,
                },
                animatedStyle,
            ]}
        >
            <Image
                style={{
                    width: props.size,
                    height: props.size,
                }}
                source={props.src}
            />
        </Animated.View>
    );

}

export default PulsingIcon;