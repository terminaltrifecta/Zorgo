import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useSharedValue,
    withSpring,
    useAnimatedStyle,
} from "react-native-reanimated";


const THUMB_SIZE = 26;
const TRACK_HEIGHT = 6;
const SLIDER_SPRING = { damping: 20, stiffness: 280, mass: 0.5 };

function clampNumber(value: number, min: number, max: number) {
    "worklet";
    return Math.min(Math.max(value, min), max);
}

function snapToStep(value: number, min: number, max: number, step: number) {
    "worklet";
    const safeStep = step > 0 ? step : 1;
    const snapped = Math.round((value - min) / safeStep) * safeStep + min;
    return clampNumber(snapped, min, max);
}

function getStepPrecision(step: number) {
    const normalized = String(step);
    if (!normalized.includes(".")) return 0;
    return normalized.split(".")[1]?.length ?? 0;
}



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
    const safeMin = Math.min(min, max);
    const safeMax = Math.max(min, max);
    const safeStep = step > 0 ? step : 1;
    const initialValue = snapToStep(value, safeMin, safeMax, safeStep);
    const [displayValue, setDisplayValue] = useState(initialValue);
    const committedValueRef = useRef(initialValue);
    const trackWidth = useSharedValue(0);
    const thumbX = useSharedValue(0);
    const panStartThumbX = useSharedValue(0);
    const isGesturing = useSharedValue(false);
    const minSv = useSharedValue(safeMin);
    const maxSv = useSharedValue(safeMax);
    const stepSv = useSharedValue(safeStep);

    const formattedDisplayValue = useMemo(() => {
        const precision = getStepPrecision(safeStep);
        const rounded =
            precision > 0
                ? displayValue.toFixed(precision)
                : String(Math.round(displayValue));
        return `${rounded}${unitSuffix}`;
    }, [displayValue, safeStep, unitSuffix]);

    useEffect(() => {
        minSv.value = safeMin;
        maxSv.value = safeMax;
        stepSv.value = safeStep;
    }, [safeMin, safeMax, safeStep, minSv, maxSv, stepSv]);

    const setDisplayValueIfChanged = useCallback(
        (nextValue: number) => {
            setDisplayValue((previousValue) =>
                previousValue === nextValue ? previousValue : nextValue
            );
        },
        []
    );

    const commitIfChanged = useCallback(
        (nextValue: number) => {
            if (nextValue === committedValueRef.current) return;
            committedValueRef.current = nextValue;
            onCommit(nextValue);
        },
        [onCommit]
    );

    const syncThumbFromValue = useCallback(
        (layoutWidth: number, v: number, animate = false) => {
            if (layoutWidth <= THUMB_SIZE) return;
            const span = layoutWidth - THUMB_SIZE;
            const range = Math.max(1e-6, safeMax - safeMin);
            const snapped = snapToStep(v, safeMin, safeMax, safeStep);
            const ratio = (snapped - safeMin) / range;
            const targetX = clampNumber(ratio * span, 0, span);
            if (!isGesturing.value) {
                thumbX.value = animate ? withSpring(targetX, SLIDER_SPRING) : targetX;
                setDisplayValueIfChanged(snapped);
            }
        },
        [safeMin, safeMax, safeStep, thumbX, isGesturing, setDisplayValueIfChanged]
    );

    useEffect(() => {
        const snapped = snapToStep(value, safeMin, safeMax, safeStep);
        committedValueRef.current = snapped;
        const w = trackWidth.value;
        if (w > THUMB_SIZE) {
            syncThumbFromValue(w, value, true);
            return;
        }
        setDisplayValueIfChanged(snapped);
    }, [value, safeMin, safeMax, safeStep, syncThumbFromValue, trackWidth, setDisplayValueIfChanged]);

    const onTrackLayout = (e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        trackWidth.value = w;
        syncThumbFromValue(w, value);
    };

    const panGesture = Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
            "worklet";
            isGesturing.value = true;
            const w = trackWidth.value;
            if (w <= THUMB_SIZE) return;
            const span = w - THUMB_SIZE;
            const fromTouch = clampNumber(e.x - THUMB_SIZE / 2, 0, span);
            thumbX.value = fromTouch;
            panStartThumbX.value = fromTouch;

            const ratio = clampNumber(fromTouch / span, 0, 1);
            const raw = minSv.value + ratio * (maxSv.value - minSv.value);
            const nextValue = snapToStep(raw, minSv.value, maxSv.value, stepSv.value);
            runOnJS(setDisplayValueIfChanged)(nextValue);
        })
        .onUpdate((e) => {
            "worklet";
            const w = trackWidth.value;
            if (w <= THUMB_SIZE) return;
            const span = w - THUMB_SIZE;
            const nextX = clampNumber(panStartThumbX.value + e.translationX, 0, span);
            thumbX.value = nextX;

            const ratio = clampNumber(nextX / span, 0, 1);
            const raw = minSv.value + ratio * (maxSv.value - minSv.value);
            const nextValue = snapToStep(raw, minSv.value, maxSv.value, stepSv.value);
            runOnJS(setDisplayValueIfChanged)(nextValue);
        })
        .onEnd(() => {
            "worklet";
            const w = trackWidth.value;
            const span = Math.max(1e-6, w - THUMB_SIZE);
            const ratio = clampNumber(thumbX.value / span, 0, 1);
            let v = minSv.value + ratio * (maxSv.value - minSv.value);
            v = snapToStep(v, minSv.value, maxSv.value, stepSv.value);
            const range = Math.max(1e-6, maxSv.value - minSv.value);
            const snappedRatio = (v - minSv.value) / range;
            const snappedX = snappedRatio * (w - THUMB_SIZE);
            thumbX.value = withSpring(snappedX, SLIDER_SPRING);

            runOnJS(setDisplayValueIfChanged)(v);
            runOnJS(commitIfChanged)(v);
        })
        .onFinalize(() => {
            "worklet";
            isGesturing.value = false;
        });

    const fillStyle = useAnimatedStyle(() => ({
        width: thumbX.value + THUMB_SIZE / 2,
    }));

    const thumbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: thumbX.value }],
    }));

    return (
        <View className="w-full py-1">
            <View className="flex-row items-center justify-between mb-2.5">
                {label ? (
                    <Text className="text-white text-lg font-semibold flex-1">
                        {label}
                    </Text>
                ) : null}
                <View
                    style={{
                        backgroundColor: "rgba(196,181,253,0.15)",
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderWidth: 1,
                        borderColor: "rgba(196,181,253,0.3)",
                    }}
                >
                    <Animated.Text className="text-zirple-200 text-base font-semibold tabular-nums">
                        {formattedDisplayValue}
                    </Animated.Text>
                </View>
            </View>
            <GestureDetector gesture={panGesture}>
                <View
                    className="justify-center"
                    style={{ height: THUMB_SIZE + 16 }}
                    onLayout={onTrackLayout}
                    collapsable={false}
                >
                    {/* Track */}
                    <View
                        className="w-full rounded-full"
                        style={{
                            height: TRACK_HEIGHT,
                            backgroundColor: "rgba(255,255,255,0.12)",
                        }}
                    >
                        {/* Fill */}
                        <Animated.View
                            className="h-full rounded-full"
                            style={[
                                fillStyle,
                                { backgroundColor: "rgb(167,139,250)" },
                            ]}
                        />
                    </View>
                    {/* Thumb */}
                    <Animated.View
                        pointerEvents="none"
                        className="absolute left-0 top-0 bottom-0 justify-center"
                        style={[{ width: THUMB_SIZE }, thumbStyle]}
                    >
                        <View
                            style={{
                                width: THUMB_SIZE,
                                height: THUMB_SIZE,
                                borderRadius: THUMB_SIZE / 2,
                                backgroundColor: "white",
                                borderWidth: 2.5,
                                borderColor: "rgb(167,139,250)",
                                shadowColor: "rgb(139,92,246)",
                                shadowOffset: { width: 0, height: 0 },
                                shadowOpacity: 0.5,
                                shadowRadius: 6,
                                elevation: 6,
                            }}
                        />
                    </Animated.View>
                </View>
            </GestureDetector>
        </View>
    );
}
