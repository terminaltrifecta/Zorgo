import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import {
    BrandingStore,
    calculateOrderTotal,
    getOrderMethod,
    Order,
    OrderItem,
} from "@zorgo";
import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import { Ionicons } from "@expo/vector-icons";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { format, addMinutes, differenceInMinutes, isToday } from "date-fns";
import { isOrderPaid } from "../hooks/useOrderSections";
import { useGetMenu } from "@zorgo";
import { twMerge } from "tailwind-merge";
import { useRouter, Href } from "expo-router";
import OrderInfoModal from "./modals/OrderInfoModal";
import {
    CreditCard,
    Check,
    MoreHoriz,
    Printer,
    MoreVert,
    NavArrowDown,
    NavArrowDownSolid,
} from "iconoir-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
const POS_METHOD_ID = 3;
const SCROLL_BOTTOM_THRESHOLD_PX = 24;
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

const OrderSummary = ({
    order,
    containerMaxHeight,
}: {
    order: Order;
    containerMaxHeight?: number;
}) => {
    const router = useRouter();
    const branding = BrandingStore((state) => state.branding);

    // order_status is authoritative for payment state.
    const isPaid = isOrderPaid(order);                          // status 2 (COMPLETED) or 6 (PAID)
    const isPartiallyPaid = order.order_status === 7;           // status 7 (PARTIALLY_PAID) — has charges but needs more
    const isKitchenComplete = order.order_status === 2;
    const isUnpaid = !isPaid;                                   // includes PENDING (1) and PARTIALLY_PAID (7)
    // order placed on a previous calendar day → show full date, not relative "Due at"
    const isHistorical = !isToday(new Date(order.time_placed));

    // Be defensive: persisted/partial orders may not have these arrays yet.
    const items = order?.items ?? [];

    const isPosOrder = order.method_id === POS_METHOD_ID;
    const isLate =
        isUnpaid &&
        differenceInMinutes(new Date(), order.time_placed) > 20;

    const charges = order?.charges ?? [];

    // charge_status 1 = successful. charge_status 3 = refunded. Exclude everything else.
    const successfulCharges = charges.filter((c) => c.charge_status === 1);

    // amountCollected: sum of charge.total (subtotal + tax + tip - discount per charge).
    // This is the actual cash/card that changed hands.
    const amountCollected = successfulCharges.reduce((sum, c) => sum + (c.total || 0), 0);

    // collectedSubtotal: sum of charge.subtotal (pre-tax item portion paid so far).
    // Backend uses this to compute remaining: remaining_pretax = order.subtotal - collectedSubtotal.
    const collectedSubtotal = successfulCharges.reduce((sum, c) => sum + (c.subtotal || 0), 0);

    // orders.subtotal = canonical item cost in cents before tax, set by the backend at order creation.
    const orderSubtotalCents = order.subtotal ?? 0;

    // Exact remaining pre-tax (mirrors cash-charge.ts and create-payment-intent.ts logic).
    const remainingSubtotalCents = Math.max(0, orderSubtotalCents - collectedSubtotal);

    // Backend applies 6% flat tax: total = round(subtotal * 0.06) + subtotal.
    // We can compute both the full expected total and the remaining total exactly.
    const orderExpectedTotal = orderSubtotalCents > 0
        ? orderSubtotalCents + Math.round(orderSubtotalCents * 0.06)
        : 0;
    const remainingTotal = remainingSubtotalCents > 0
        ? remainingSubtotalCents + Math.round(remainingSubtotalCents * 0.06)
        : 0;

    const tipCollected = successfulCharges.reduce((sum, c) => sum + (c.tip || 0), 0);
    const taxCollected = successfulCharges.reduce((sum, c) => sum + (c.tax || 0), 0);
    const discountCollected = successfulCharges.reduce((sum, c) => sum + (c.discount || 0), 0);
    const serviceFeeCollected = successfulCharges.reduce((sum, c) => sum + (c.service_fee || 0), 0);

    // For unpaid orders (no charges yet), estimate breakdown from order.subtotal
    const estimatedTax = Math.round(orderSubtotalCents * 0.06);

    const fmt = (cents: number) => "$" + (cents / 100).toFixed(2);

    const handlePayOrder = () => {
        router.push(`/payment?orderId=${order.order_id}` as Href);
    };

    const [orderInfoModalOpen, setOrderInfoModalOpen] = useState(false);
    const [scrollViewportHeight, setScrollViewportHeight] = useState(0);
    const [scrollContentHeight, setScrollContentHeight] = useState(0);
    const [showScrollDownHint, setShowScrollDownHint] = useState(false);
    const [headerHeight, setHeaderHeight] = useState(0);
    const lastScrollYRef = useRef(0);

    const scrollMaxHeight =
        containerMaxHeight && headerHeight
            ? Math.max(containerMaxHeight - headerHeight, 0)
            : undefined;

    const updateScrollHintVisibility = useCallback(
        (offsetY: number, viewportHeight: number, contentHeight: number) => {
            const isScrollable = contentHeight > viewportHeight + 8;
            const isAtBottom =
                offsetY + viewportHeight >=
                contentHeight - SCROLL_BOTTOM_THRESHOLD_PX;

            const nextVisible = isScrollable && !isAtBottom;
            setShowScrollDownHint((prev) =>
                prev === nextVisible ? prev : nextVisible,
            );
        },
        [],
    );

    useEffect(() => {
        updateScrollHintVisibility(
            lastScrollYRef.current,
            scrollViewportHeight,
            scrollContentHeight,
        );
    }, [scrollContentHeight, scrollViewportHeight, updateScrollHintVisibility]);

    const openOrderInfo = useCallback(() => {
        setOrderInfoModalOpen(true);
    }, []);

    return (
        <AnimatedButton
            onPress={openOrderInfo}
            className={twMerge(
                "bg-darkerBg rounded-2xl m-5 overflow-hidden border-2",
                isPosOrder && isUnpaid
                    ? "border-amber-500"
                    : "border-[rgba(255,255,255,0.25)]",
                isKitchenComplete && "opacity-60",
            )}
            style={{
                elevation: 10,
                flexGrow: 0,
                flexShrink: 1,
                ...(containerMaxHeight
                    ? { maxHeight: containerMaxHeight }
                    : {}),
            }}
        >
            {/* modals */}
            <OrderInfoModal
                order={order}
                open={orderInfoModalOpen}
                setOpen={setOrderInfoModalOpen}
            />
            <View
                className="p-5 bg-lighterBg"
                onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
            >
                {/* name and buttons */}
                <View className="flex-row justify-between items-center">
                    {/* left side: name and due time */}
                    <View className="flex-1">
                        <Text className="text-2xl font-semibold text-white">
                            {order.customer.first_name +
                                " " +
                                order.customer.last_name}
                        </Text>

                        <Text className="text-white text-xl opacity-75">
                            #{order.order_id}{" "}
                            {order.type_id === 1 ? "Dine In" : "To Go"}
                        </Text>

                        {isUnpaid && !isHistorical && (
                            <Text className="text-white text-xl opacity-75">
                                Due at{" "}
                                {format(
                                    addMinutes(order.time_placed, 20),
                                    "h:mm a",
                                )}
                            </Text>
                        )}

                        {(isPaid || isHistorical) && (
                            <Text className="text-white text-xl opacity-75 text-wrap">
                                {isHistorical && isUnpaid ? "Placed " : "Ordered "}
                                {format(
                                    new Date(order.time_placed),
                                    "MM/d/yy h:mm a",
                                )}
                            </Text>
                        )}
                    </View>

                    {/* right side: paid / partial badge or overflow menu */}
                    {isPaid ? (
                        <View className="flex-row items-center gap-1 bg-green-800 rounded-full px-3 py-1">
                            <Check width={14} height={14} strokeWidth={3} color="white" />
                            <Text className="text-white text-sm font-semibold">Paid</Text>
                        </View>
                    ) : isPartiallyPaid ? (
                        <View className="flex-row items-center gap-1 bg-amber-700 rounded-full px-3 py-1">
                            <Text className="text-white text-sm font-semibold">Partial</Text>
                        </View>
                    ) : (
                        <Pressable onPress={openOrderInfo}>
                            <MoreVert
                                width={24}
                                height={24}
                                strokeWidth={2}
                                color="white"
                            />
                        </Pressable>
                    )}
                </View>
            </View>

            <ScrollView
                style={
                    scrollMaxHeight ? { maxHeight: scrollMaxHeight } : undefined
                }
                contentContainerStyle={{ padding: 20 }}
                nestedScrollEnabled
                scrollEventThrottle={16}
                onLayout={(e) => {
                    const height = e.nativeEvent.layout.height;
                    setScrollViewportHeight(height);
                    updateScrollHintVisibility(
                        lastScrollYRef.current,
                        height,
                        scrollContentHeight,
                    );
                }}
                onContentSizeChange={(_, height) => {
                    setScrollContentHeight(height);
                    updateScrollHintVisibility(
                        lastScrollYRef.current,
                        scrollViewportHeight,
                        height,
                    );
                }}
                onScroll={(e) => {
                    const y = e.nativeEvent.contentOffset.y;
                    lastScrollYRef.current = y;
                    updateScrollHintVisibility(
                        y,
                        scrollViewportHeight,
                        scrollContentHeight,
                    );
                }}
            >
                {items.map((item: OrderItem, index: number) => (
                    <View className="flex-row mb-8" key={index}>
                        <Text
                            className={twMerge(
                                "text-xl font-bold mr-2.5 text-white",
                            )}
                        >
                            {item.quantity} x
                        </Text>

                        <View className="flex-1">
                            <Text className="text-xl font-semibold text-white">
                                {item.name}
                            </Text>

                            <View>
                                {/* Render rules selections */}
                                {item.selections?.map(
                                    (
                                        ruleSelection: any,
                                        ruleSelectionIndex: number,
                                    ) => {
                                        const ruleString =
                                            ruleSelection.selections
                                                .map(
                                                    (selection: any) =>
                                                        selection.name,
                                                )
                                                .join(", ");
                                        return (
                                            <View
                                                key={`${order.order_id}:${item.order_item_id ?? item.item_id}:${ruleSelection.rule_id ?? "rule"}:${ruleSelection.group_name ?? ""}:${ruleSelectionIndex}`}
                                            >
                                                <Text className="text-lg font-semibold text-white">
                                                    <Text
                                                        style={{
                                                            color: "rgba(255,255,255,0.5)",
                                                        }}
                                                    >
                                                        {
                                                            ruleSelection.group_name
                                                        }
                                                        :{" "}
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            color: "rgba(255,255,255,.75)",
                                                        }}
                                                    >
                                                        {ruleString}
                                                    </Text>
                                                </Text>
                                            </View>
                                        );
                                    },
                                )}

                                {item.components &&
                                    item.components.length > 0 && (
                                        <View>
                                            <Text className="text-lg font-semibold text-white">
                                                <Text
                                                    style={{
                                                        color: "rgba(255,255,255,0.5)",
                                                    }}
                                                >
                                                    Removed Ingredients:{" "}
                                                </Text>
                                                <Text
                                                    style={{
                                                        color: "rgba(255,255,255,.75)",
                                                    }}
                                                >
                                                    {item.components
                                                        .filter(
                                                            (component: any) =>
                                                                component.quantity_servings ===
                                                                0,
                                                        )
                                                        .map(
                                                            (component: any) =>
                                                                component.name,
                                                        )
                                                        .join(", ")}
                                                </Text>
                                            </Text>
                                        </View>
                                    )}

                                {item.comments && (
                                    <Text className="text-lg font-semibold text-white">
                                        <Text
                                            style={{
                                                color: "rgba(255,255,255,0.5)",
                                            }}
                                        >
                                            Comments from customer:{" "}
                                        </Text>
                                        <Text
                                            style={{
                                                color: "rgba(255,255,255,.75)",
                                            }}
                                        >
                                            {item.comments}
                                        </Text>
                                    </Text>
                                )}
                            </View>
                        </View>
                    </View>
                ))}
                {/* Charge breakdown */}
                {(orderSubtotalCents > 0 || amountCollected > 0) && (
                    <View className="mt-4 border-t-2 border-[rgba(255,255,255,0.1)] pt-3 gap-1.5">
                        {/* Line items — actual charges if paid, estimated if not */}
                        <View className="flex-row justify-between">
                            <Text className="text-base text-white opacity-60">Subtotal</Text>
                            <Text className="text-base text-white">
                                {fmt(amountCollected > 0 ? collectedSubtotal : orderSubtotalCents)}
                            </Text>
                        </View>

                        {discountCollected > 0 && (
                            <View className="flex-row justify-between">
                                <Text className="text-base text-white opacity-60">Discount</Text>
                                <Text className="text-base text-green-400">{"-" + fmt(discountCollected)}</Text>
                            </View>
                        )}

                        <View className="flex-row justify-between">
                            <Text className="text-base text-white opacity-60">Tax (6%)</Text>
                            <Text className="text-base text-white">
                                {fmt(amountCollected > 0 ? taxCollected : estimatedTax)}
                            </Text>
                        </View>

                        {serviceFeeCollected > 0 && (
                            <View className="flex-row justify-between">
                                <Text className="text-base text-white opacity-60">Service fee</Text>
                                <Text className="text-base text-white">{fmt(serviceFeeCollected)}</Text>
                            </View>
                        )}

                        {tipCollected > 0 && (
                            <View className="flex-row justify-between">
                                <Text className="text-base text-white opacity-60">Tip</Text>
                                <Text className="text-base text-white">{fmt(tipCollected)}</Text>
                            </View>
                        )}

                        {/* Total row */}
                        <View className="flex-row justify-between border-t-2 border-[rgba(255,255,255,0.1)] mt-1 pt-2">
                            <Text className="text-xl font-bold text-white">
                                {isPartiallyPaid ? "Paid" : "Total"}
                            </Text>
                            <Text className="text-xl font-bold text-white">
                                {fmt(amountCollected > 0 ? amountCollected : orderExpectedTotal)}
                            </Text>
                        </View>

                        {/* Remaining — only for partial payment */}
                        {isPartiallyPaid && remainingTotal > 0 && (
                            <View className="flex-row justify-between">
                                <Text className="text-xl font-bold text-amber-400">Remaining</Text>
                                <Text className="text-xl font-bold text-amber-400">{fmt(remainingTotal)}</Text>
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>

            {showScrollDownHint ? (
                <View
                    pointerEvents="none"
                    className="bg-darkerBg p-2 border-2 border-transparent rounded-full opacity-75"
                    style={[styles.scrollDownHint, { elevation: 0 }]}
                >
                    <NavArrowDown
                        width={25}
                        height={25}
                        strokeWidth={3}
                        color="white"
                    />
                </View>
            ) : isPosOrder && isUnpaid ? (
                <AnimatedButton
                    style={styles.scrollDownHint}
                    className="bg-amber-500 px-3 py-2 border-2 border-amber-400 rounded-full flex-row items-center gap-1"
                    onPress={handlePayOrder}
                >
                    <CreditCard width={18} height={18} strokeWidth={2} color="white" />
                    <Text className="text-white text-sm font-bold">
                        {isPartiallyPaid ? "Pay Rest" : "Pay"}
                    </Text>
                </AnimatedButton>
            ) : !isKitchenComplete ? (
                <AnimatedButton
                    style={styles.scrollDownHint}
                    className="bg-darkerBg p-2 border-2 border-faintWhite rounded-full"
                    onPress={() =>
                        void useOrderStore
                            .getState()
                            .completeOrder(order.order_id)
                    }
                >
                    <Check
                        width={25}
                        height={25}
                        strokeWidth={3}
                        color="white"
                    />
                </AnimatedButton>
            ) : null}
        </AnimatedButton>
    );
};
const styles = StyleSheet.create({
    shadow: {
        shadowColor: "rgba(75,75,100, 0.75)",
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 16,
        elevation: 10,
    },
    scrollDownHint: {
        position: "absolute",
        right: 14,
        bottom: 14,
        elevation: 6,
    },
});

export default OrderSummary;
