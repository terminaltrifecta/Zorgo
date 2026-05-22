import { Redirect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    SessionStore,
    DeviceStore,
} from "@zorgo/native/store";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    LocationStore,
} from "@zorgo/universal/store";
import { Order, ReceiptStyle, testOrder } from "@zorgo";

import { Text, View } from "react-native";
import { Receipt } from "@zorgo/native/components";
import PrinterStore from "@zorgo/native/store/PrinterStore";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
} from "react-native-reanimated";

type ReceiptPreview = {
    type: "customer" | "kitchen" | "merchant";
    style: ReceiptStyle;
};

export default function ReceiptDebug() {
    const receiptStyles = PrinterStore((state) => state.receiptStyles);
    const receiptPreviews = useMemo(
        () =>
            (["customer", "kitchen", "merchant"] as const)
                .map((type) => {
                    const style = receiptStyles.get(type);
                    return style ? { type, style } : null;
                })
                .filter((preview): preview is ReceiptPreview => Boolean(preview)),
        [receiptStyles],
    );
    const [receiptPreviewIndex, setReceiptPreviewIndex] = useState(0);
    const activeReceiptPreview = receiptPreviews[receiptPreviewIndex];
    const previewX = useSharedValue(500);
    const previewY = useSharedValue(96);
    const dragStartX = useSharedValue(0);
    const dragStartY = useSharedValue(0);

    useEffect(() => {
        if (receiptPreviewIndex >= receiptPreviews.length) {
            setReceiptPreviewIndex(0);
        }
    }, [receiptPreviewIndex, receiptPreviews.length]);

    const cycleReceiptPreview = useCallback(() => {
        setReceiptPreviewIndex((index) => {
            if (receiptPreviews.length === 0) return 0;
            return (index + 1) % receiptPreviews.length;
        });
    }, [receiptPreviews.length]);

    const dragReceiptPreview = Gesture.Pan()
        .onBegin(() => {
            "worklet";
            dragStartX.value = previewX.value;
            dragStartY.value = previewY.value;
        })
        .onUpdate((event) => {
            "worklet";
            previewX.value = dragStartX.value + event.translationX;
            previewY.value = dragStartY.value + event.translationY;
        });

    const cycleReceiptPreviewTap = Gesture.Tap()
        .numberOfTaps(2)
        .onEnd((_event, success) => {
            "worklet";
            if (success) {
                runOnJS(cycleReceiptPreview)();
            }
        });

    const receiptPreviewGesture = Gesture.Simultaneous(
        dragReceiptPreview,
        cycleReceiptPreviewTap,
    );

    const receiptPreviewStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: previewX.value },
            { translateY: previewY.value },
        ],
    }));
    return (
        <>
            {activeReceiptPreview && (
                <GestureDetector gesture={receiptPreviewGesture}>
                    <Animated.View
                        className="absolute"
                        style={[{ zIndex: 1000 }, receiptPreviewStyle]}
                        collapsable={false}
                    >
                        <View className="mb-2 self-start rounded-full bg-black/80 px-3 py-1">
                            <Text className="text-xs font-semibold uppercase tracking-wide text-white">
                                {activeReceiptPreview.type} receipt - double tap to switch
                            </Text>
                        </View>
                        <Receipt
                            order={testOrder as unknown as Order}
                            config={activeReceiptPreview.style}
                        />
                    </Animated.View>
                </GestureDetector>
            )})
        </>
    );
}