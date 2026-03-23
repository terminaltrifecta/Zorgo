import React, { useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    ActivityIndicator,
    Image,
} from "react-native";
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";
// react-native-external-display throws at module evaluation if its native
// module isn't initialized (e.g. no external display hardware present).
// Guard the require so the rest of the layout can still load.
let ExternalDisplay: React.ComponentType<any> | null = null;
let useExternalDisplay: () => Record<string, any> = () => ({});
try {
    const mod = require("react-native-external-display");
    ExternalDisplay = mod.default;
    useExternalDisplay = mod.useExternalDisplay;
} catch {
    // External display hardware not available — CustomerDisplay will be a no-op.
}
import { CartStore, BrandingStore } from "@zorgo/universal/store";
import { StripeStore } from "@zorgo/native/store";
import {
    calculateItemPrice,
    calculateOrderTotal,
} from "@zorgo/universal/utils/priceUtils";
import { FranchiseBranding, OrderItem } from "@zorgo/universal/interfaces";
import { LocationStore } from "@zorgo/universal/store";

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

// ─── Sub-views ────────────────────────────────────────────────────────────────

function PulsingImage({ source, size }: { source: any; size: number }) {
    const scale = useSharedValue(1);

    useEffect(() => {
        scale.value = withRepeat(
            withTiming(1.3, {
                duration: 1200,
                easing: Easing.inOut(Easing.sin),
            }),
            -1,
            true,
        );
        return () => cancelAnimation(scale);
    }, [scale]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    return (
        <Animated.View style={[{ width: size, height: size }, animatedStyle]}>
            <Image
                source={source}
                style={{ width: size, height: size, resizeMode: "contain" }}
            />
        </Animated.View>
    );
}

function IdleView({
    branding,
    imageSource,
}: {
    branding: FranchiseBranding;
    imageSource?: any;
}) {
    const locationName = LocationStore((state) => state.selectedLocation?.name);
    return (
        <View className=" w-full h-full p-8 flex-1 flex-col bg-black">
            <View className="flex-[1] items-center justify-center gap-6 ">
                <Text className="text-8xl font-bold text-white text-center">
                    Welcome to {locationName}!
                </Text>
            </View>

            <View className="flex-[1] items-center justify-center">
                {imageSource && (
                    <PulsingImage source={imageSource} size={500} />
                )}
            </View>

            <View className="flex-[1]">
                <Text className="text-xl font-bold text-white text-center mt-auto">
                    Like what you see? Order online at amigosstreettacos.net for
                    our latest offers!
                </Text>
            </View>
        </View>
    );
}

function OrderLineItem({ item, color }: { item: OrderItem; color: string }) {
    const price = calculateItemPrice(item);
    return (
        <View style={styles.lineItem}>
            <View style={styles.lineItemLeft}>
                <Text style={[styles.lineItemQty, { color }]}>
                    {item.quantity}×
                </Text>
                <Text
                    style={[styles.lineItemName, { color }]}
                    numberOfLines={1}
                >
                    {item.name}
                </Text>
            </View>
            <Text style={[styles.lineItemPrice, { color }]}>{fmt(price)}</Text>
        </View>
    );
}

function OrderSummaryView({
    branding,
    subtotal,
    tip,
    total,
    items,
}: {
    branding: FranchiseBranding;
    subtotal: number;
    tip: number;
    total: number;
    items: OrderItem[];
}) {
    const textColor = branding.background_text;
    const accentColor = branding.primary_color;

    return (
        <View style={styles.summaryContainer}>
            {/* Header */}
            <View
                style={[styles.summaryHeader, { backgroundColor: accentColor }]}
            >
                <Text
                    style={[
                        styles.summaryHeaderText,
                        { color: branding.primary_text },
                    ]}
                >
                    Your Order
                </Text>
            </View>

            {/* Items list */}
            <ScrollView
                style={styles.itemsList}
                contentContainerStyle={styles.itemsListContent}
                showsVerticalScrollIndicator={false}
            >
                {items.map((item, index) => (
                    <OrderLineItem
                        key={`${item.item_id}-${index}`}
                        item={item}
                        color={textColor}
                    />
                ))}
            </ScrollView>

            {/* Totals */}
            <View
                style={[
                    styles.totalsContainer,
                    { borderTopColor: accentColor },
                ]}
            >
                <TotalRow
                    label="Subtotal"
                    value={fmt(subtotal)}
                    textColor={textColor}
                />
                {tip > 0 && (
                    <TotalRow
                        label="Tip"
                        value={fmt(tip)}
                        textColor={textColor}
                    />
                )}
                <View
                    style={[
                        styles.grandTotalRow,
                        { borderTopColor: accentColor },
                    ]}
                >
                    <Text
                        style={[styles.grandTotalLabel, { color: accentColor }]}
                    >
                        Total
                    </Text>
                    <Text
                        style={[styles.grandTotalValue, { color: accentColor }]}
                    >
                        {fmt(total)}
                    </Text>
                </View>
            </View>
        </View>
    );
}

function TotalRow({
    label,
    value,
    textColor,
}: {
    label: string;
    value: string;
    textColor: string;
}) {
    return (
        <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: textColor }]}>
                {label}
            </Text>
            <Text style={[styles.totalValue, { color: textColor }]}>
                {value}
            </Text>
        </View>
    );
}

function ProcessingView({ branding }: { branding: FranchiseBranding }) {
    return (
        <View style={styles.centeredFill}>
            <ActivityIndicator
                size="large"
                color={branding.primary_color}
                style={{ marginBottom: 24 }}
            />
            <Text
                style={[
                    styles.statusHeading,
                    { color: branding.background_text },
                ]}
            >
                Processing payment…
            </Text>
            <Text
                style={[
                    styles.statusSubtext,
                    { color: branding.background_text },
                ]}
            >
                Please do not remove your card
            </Text>
        </View>
    );
}

function ThankYouView({ branding }: { branding: FranchiseBranding }) {
    return (
        <View style={styles.centeredFill}>
            <View
                style={[
                    styles.thankYouBadge,
                    { backgroundColor: branding.primary_color },
                ]}
            >
                <Text
                    style={[
                        styles.thankYouCheck,
                        { color: branding.primary_text },
                    ]}
                >
                    ✓
                </Text>
            </View>
            <Text
                style={[
                    styles.statusHeading,
                    { color: branding.background_text },
                ]}
            >
                Thank you!
            </Text>
            <Text
                style={[
                    styles.statusSubtext,
                    { color: branding.background_text },
                ]}
            >
                Your order has been placed
            </Text>
        </View>
    );
}

function FailedView({ branding }: { branding: FranchiseBranding }) {
    return (
        <View style={styles.centeredFill}>
            <Text style={[styles.statusHeading, { color: "#EF4444" }]}>
                Payment failed
            </Text>
            <Text
                style={[
                    styles.statusSubtext,
                    { color: branding.background_text },
                ]}
            >
                Please try again or use a different method
            </Text>
        </View>
    );
}

// ─── Root component ───────────────────────────────────────────────────────────

export default function CustomerDisplay() {
    const screens = useExternalDisplay();
    const screenId = Object.keys(screens)[0];

    const workingOrder = CartStore((s) => s.workingOrder);
    const selectedTip = CartStore((s) => s.selectedTip);
    const branding = BrandingStore((s) => s.branding);
    const paymentStatus = StripeStore((s) => s.paymentStatus);

    const hasItems = workingOrder.items.length > 0;
    const subtotal = hasItems ? calculateOrderTotal(workingOrder) : 0;
    const tip = selectedTip ?? 0;
    const total = subtotal + tip;

    const activePayment =
        paymentStatus !== null && paymentStatus !== "canceled";
    const isProcessing =
        activePayment &&
        paymentStatus !== "succeeded" &&
        paymentStatus !== "failed";
    const isSucceeded = paymentStatus === "succeeded";
    const isFailed = paymentStatus === "failed";

    if (!screenId || !ExternalDisplay) return null;

    return (
        <ExternalDisplay screen={screenId} fallbackInMainScreen={false}>
            <View
                style={[
                    styles.root,
                    { backgroundColor: branding.background_color },
                ]}
            >
                {isFailed ? (
                    <FailedView branding={branding} />
                ) : isSucceeded ? (
                    <ThankYouView branding={branding} />
                ) : isProcessing ? (
                    <ProcessingView branding={branding} />
                ) : hasItems ? (
                    <OrderSummaryView
                        branding={branding}
                        subtotal={subtotal}
                        tip={tip}
                        total={total}
                        items={workingOrder.items}
                    />
                ) : (
                    <IdleView
                        branding={branding}
                        imageSource={require("../../assets/images/amigoslogo.png")}
                    />
                )}
            </View>
        </ExternalDisplay>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },

    // Idle
    centeredFill: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 40,
    },
    idleBadge: {
        width: 220,
        height: 220,
        borderRadius: 110,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 28,
        elevation: 8,
    },
    idleTagline: {
        fontSize: 36,
        fontWeight: "700",
        letterSpacing: 1,
    },
    idleSubtext: {
        fontSize: 20,
        opacity: 0.6,
        textAlign: "center",
    },

    // Order summary
    summaryContainer: {
        flex: 1,
    },
    summaryHeader: {
        paddingHorizontal: 32,
        paddingVertical: 20,
    },
    summaryHeaderText: {
        fontSize: 28,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    itemsList: {
        flex: 1,
    },
    itemsListContent: {
        paddingHorizontal: 32,
        paddingVertical: 16,
        gap: 12,
    },
    lineItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 4,
    },
    lineItemLeft: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        gap: 10,
        marginRight: 16,
    },
    lineItemQty: {
        fontSize: 18,
        fontWeight: "600",
        opacity: 0.6,
        minWidth: 32,
    },
    lineItemName: {
        fontSize: 20,
        fontWeight: "500",
        flex: 1,
    },
    lineItemPrice: {
        fontSize: 20,
        fontWeight: "600",
    },

    // Totals
    totalsContainer: {
        paddingHorizontal: 32,
        paddingVertical: 20,
        borderTopWidth: 2,
        gap: 8,
    },
    totalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    totalLabel: {
        fontSize: 20,
        opacity: 0.7,
    },
    totalValue: {
        fontSize: 20,
        fontWeight: "500",
    },
    grandTotalRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
    },
    grandTotalLabel: {
        fontSize: 28,
        fontWeight: "700",
    },
    grandTotalValue: {
        fontSize: 28,
        fontWeight: "700",
    },

    // Status screens (processing / thank-you / failed)
    statusHeading: {
        fontSize: 36,
        fontWeight: "700",
        marginBottom: 12,
        textAlign: "center",
    },
    statusSubtext: {
        fontSize: 20,
        opacity: 0.6,
        textAlign: "center",
    },
    thankYouBadge: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 28,
        elevation: 8,
    },
    thankYouCheck: {
        fontSize: 60,
        fontWeight: "700",
        lineHeight: 68,
    },
});
