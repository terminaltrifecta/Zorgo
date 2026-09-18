import { useEffect, useRef, useState } from "react";
import { Order, ReceiptConfig } from "@zorgo";

import { Pressable, Text, View } from "react-native";
import { Receipt } from "@zorgo/native/components";
import { PrinterStore } from "@zorgo/native/store";
import type { PrintJob } from "@zorgo/universal/interfaces";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

type ReceiptSnapshot = { jobId: string; order: Order; config: ReceiptConfig };

/**
 * Dev-only floating preview of the last receipt a print button enqueued — the
 * same order + config PosHiddenPrintSurfaces rasterizes and sends to hardware,
 * rendered on-screen instead of off at (2000, 2000).
 *
 * Reads straight off PrinterStore's job map rather than `currentJobId`: a job
 * only becomes "current" once the queue matches it to a connected printer
 * (queue.ts's processNext), so with no printer nearby it sits at `status:
 * "pending"` forever and `currentJobId` never fires. The job itself — order,
 * receiptStyle — is already known at enqueue time regardless, so this picks
 * the newest PrintOrderRequest job in the map instead.
 */
export default function ReceiptDebug() {
    const latestOrderJob = PrinterStore((s) => {
        let latest: PrintJob | undefined;
        for (const job of s.jobs.values()) {
            if (job.data.requestType !== "PrintOrderRequest" || !job.receiptStyle) continue;
            if (!latest || job.createdAt > latest.createdAt) latest = job;
        }
        return latest;
    });
    const [snapshot, setSnapshot] = useState<ReceiptSnapshot | null>(null);
    const seenJobIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!latestOrderJob || latestOrderJob.data.requestType !== "PrintOrderRequest" || !latestOrderJob.receiptStyle) return;
        if (seenJobIdRef.current === latestOrderJob.id) return;
        seenJobIdRef.current = latestOrderJob.id;
        setSnapshot({ jobId: latestOrderJob.id, order: latestOrderJob.data.order, config: latestOrderJob.receiptStyle });
    }, [latestOrderJob]);

    const previewX = useSharedValue(500);
    const previewY = useSharedValue(96);
    const dragStartX = useSharedValue(0);
    const dragStartY = useSharedValue(0);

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

    const receiptPreviewStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: previewX.value }, { translateY: previewY.value }],
    }));

    // ponytail: env check last, after every hook — __DEV__ never flips within a
    // running bundle, so this never changes which hooks run.
    if (!__DEV__ || !snapshot) return null;

    return (
        <GestureDetector gesture={dragReceiptPreview}>
            <Animated.View className="absolute" style={[{ zIndex: 1000 }, receiptPreviewStyle]} collapsable={false}>
                <View className="mb-2 flex-row items-center gap-2 self-start rounded-full bg-black/80 px-3 py-1">
                    <Text className="text-xs font-semibold uppercase tracking-wide text-white">
                        DEV — last printed receipt
                    </Text>
                    <Pressable onPress={() => setSnapshot(null)} hitSlop={8}>
                        <Text className="text-xs font-bold text-white">✕</Text>
                    </Pressable>
                </View>
                <Receipt order={snapshot.order} config={snapshot.config} />
            </Animated.View>
        </GestureDetector>
    );
}
