import { useCallback, useEffect } from "react";
import { View, Text } from "react-native";
import { useSharedValue, withSpring, useAnimatedStyle } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { LayoutChangeEvent } from "react-native";
import { clamp } from "react-native-reanimated";


const THUMB_SIZE = 22;
const TRACK_HEIGHT = 4;
const SLIDER_SPRING = { damping: 20, stiffness: 280, mass: 0.5 };



export default function NumericSlider(
    { label,
        min,
        max,
        step,
        value,
        onCommit,
        unitSuffix
    }: {
        label: string,
        min: number,
        max: number,
        step: number,
        value: number,
        onCommit: (value: number) => void,
        unitSuffix: string
    }
) {
    const trackWidth = useSharedValue(0);
    const thumbX = useSharedValue(0);
    const panStartThumbX = useSharedValue(0);
    const minSv = useSharedValue(min);
    const maxSv = useSharedValue(max);
    const stepSv = useSharedValue(step);

    useEffect(() => {
        minSv.value = min;
        maxSv.value = max;
        stepSv.value = step;
    }, [min, max, step, minSv, maxSv, stepSv]);

    const commit = useCallback(
        (v: number) => {
            onCommit(v);
        },
        [onCommit]
    );

    const syncThumbFromValue = useCallback(
        (layoutWidth: number, v: number) => {
            if (layoutWidth <= THUMB_SIZE) return;
            const span = layoutWidth - THUMB_SIZE;
            const ratio = (v - min) / (max - min);
            thumbX.value = clamp(ratio * span, 0, span);
        },
        [min, max, thumbX]
    );

    useEffect(() => {
        const w = trackWidth.value;
        if (w > THUMB_SIZE) {
            syncThumbFromValue(w, value);
        }
    }, [value, min, max, syncThumbFromValue, trackWidth]);

    const onTrackLayout = (e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        trackWidth.value = w;
        syncThumbFromValue(w, value);
    };

    const panGesture = Gesture.Pan()
        .onBegin((e) => {
            "worklet";
            const w = trackWidth.value;
            if (w <= THUMB_SIZE) return;
            const span = w - THUMB_SIZE;
            const fromTouch = clamp(e.x - THUMB_SIZE / 2, 0, span);
            thumbX.value = fromTouch;
            panStartThumbX.value = fromTouch;
        })
        .onUpdate((e) => {
            "worklet";
            const w = trackWidth.value;
            if (w <= THUMB_SIZE) return;
            const span = w - THUMB_SIZE;
            thumbX.value = clamp(panStartThumbX.value + e.translationX, 0, span);
        })
        .onEnd(() => {
            "worklet";
            const w = trackWidth.value;
            const span = Math.max(1e-6, w - THUMB_SIZE);
            const ratio = clamp(thumbX.value / span, 0, 1);
            let v = minSv.value + ratio * (maxSv.value - minSv.value);
            const st = stepSv.value;
            v = Math.round((v - minSv.value) / st) * st + minSv.value;
            v = clamp(v, minSv.value, maxSv.value);
            const snappedRatio = (v - minSv.value) / (maxSv.value - minSv.value);
            const snappedX = snappedRatio * (w - THUMB_SIZE);
            thumbX.value = withSpring(snappedX, SLIDER_SPRING);

            commit(v);

        });

    const fillStyle = useAnimatedStyle(() => ({
        width: thumbX.value + THUMB_SIZE / 2,
    }));

    const thumbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: thumbX.value }],
    }));

    const valueLabel = () => {
        const w = trackWidth.value;
        const span = Math.max(1e-6, w - THUMB_SIZE);
        const ratio = clamp(thumbX.value / span, 0, 1);
        const raw = minSv.value + ratio * (maxSv.value - minSv.value);
        const rounded = Math.round(raw);
        return `${rounded}${unitSuffix}`;
    };

    return (
        <View className="w-full px-3 py-3 border-b border-white/10">
            <View className="flex-row items-center justify-between mb-2">
                <Text className="text-white text-[18px] font-semibold">{label}</Text>
                <Animated.Text className="text-white text-[18px] font-mono tabular-nums">
                    {valueLabel()}
                </Animated.Text>
            </View>
            <GestureDetector gesture={panGesture}>
                <View
                    className="justify-center"
                    style={{ height: THUMB_SIZE + 12 }}
                    onLayout={onTrackLayout}
                    collapsable={false}
                >
                    <View
                        className="w-full rounded-full bg-white/15"
                        style={{ height: TRACK_HEIGHT }}
                    >
                        <Animated.View
                            className="h-full rounded-full bg-zirple-200"
                            style={fillStyle}
                        />
                    </View>
                    <Animated.View
                        pointerEvents="none"
                        className="absolute left-0 top-0 bottom-0 justify-center"
                        style={[{ width: THUMB_SIZE, height: THUMB_SIZE }, thumbStyle]}
                    >
                        <View
                            className="w-full h-full rounded-full bg-white border-2 border-zirple-200"
                            style={{
                                shadowColor: "#000",
                                shadowOffset: { width: 0, height: 1 },
                                shadowOpacity: 0.25,
                                shadowRadius: 2,
                                elevation: 3,
                            }}
                        />
                    </Animated.View>
                </View>
            </GestureDetector>
        </View>
    );
}
