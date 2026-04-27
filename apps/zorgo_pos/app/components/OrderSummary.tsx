import { View, Text, Pressable, ScrollView } from "react-native";
import { aggergateCharges, Order, OrderItem } from "@zorgo";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { format, addMinutes, isToday } from "date-fns";
import { isOrderPaid } from "../hooks/useOrderSections";
import { twMerge } from "tailwind-merge";
import { useRouter, Href } from "expo-router";
import OrderInfoModal from "./modals/OrderInfoModal";
import {
    CreditCard,
    Check,
    MoreVert,
    NavArrowDown,
} from "iconoir-react-native";
import {
    useCallback,
    useEffect,
    memo,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

const POS_METHOD_ID = 3;
const SCROLL_BOTTOM_THRESHOLD_PX = 24;
const FLAT_TAX_RATE = 0.06;
/** Bottom inset when scroll-hint pill overlays the scroll area. */
const SCROLL_CONTENT_SCROLL_HINT_INSET = 48;

/** Fixed inner card width; horizontal list cells use `ORDER_SUMMARY_LIST_CELL_WIDTH_PX`. */
export const ORDER_SUMMARY_CARD_WIDTH_PX = 300;
/** Matches root `m-5` horizontal inset (1.25rem). */
export const ORDER_SUMMARY_HORIZONTAL_MARGIN_PX = 20;
export const ORDER_SUMMARY_LIST_CELL_WIDTH_PX =
    ORDER_SUMMARY_CARD_WIDTH_PX + 2 * ORDER_SUMMARY_HORIZONTAL_MARGIN_PX;

const MUTED_LABEL = "rgba(255,255,255,0.5)";
const MUTED_VALUE = "rgba(255,255,255,.75)";

type OrderSummaryFinance = {
    amountCollected: number;
    collectedSubtotal: number;
    tipCollected: number;
    taxCollected: number;
    discountCollected: number;
    serviceFeeCollected: number;
    orderSubtotalCents: number;
    remainingSubtotalCents: number;
    orderExpectedTotal: number;
    remainingTotal: number;
    estimatedTax: number;
};

function getOrderSummaryFinance(order: Order): OrderSummaryFinance {
    const charges = order?.charges ?? [];
    const successfulCharges = charges.filter((c) => c.charge_status === 1);
    const agg = aggergateCharges(successfulCharges);

    const amountCollected = agg.total;
    const collectedSubtotal = agg.subtotal;
    const orderSubtotalCents = order.subtotal ?? 0;
    const remainingSubtotalCents = Math.max(
        0,
        orderSubtotalCents - collectedSubtotal,
    );

    const orderExpectedTotal =
        orderSubtotalCents > 0
            ? orderSubtotalCents +
            Math.round(orderSubtotalCents * FLAT_TAX_RATE)
            : 0;
    const remainingTotal =
        remainingSubtotalCents > 0
            ? remainingSubtotalCents +
            Math.round(remainingSubtotalCents * FLAT_TAX_RATE)
            : 0;

    return {
        amountCollected,
        collectedSubtotal,
        tipCollected: agg.tip || 0,
        taxCollected: agg.tax,
        discountCollected: agg.discount || 0,
        serviceFeeCollected: agg.service_fee || 0,
        orderSubtotalCents,
        remainingSubtotalCents,
        orderExpectedTotal,
        remainingTotal,
        estimatedTax: Math.round(orderSubtotalCents * FLAT_TAX_RATE),
    };
}

function useOrderSummaryScrollHint() {
    const [scrollViewportHeight, setScrollViewportHeight] = useState(0);
    const [scrollContentHeight, setScrollContentHeight] = useState(0);
    const [showScrollDownHint, setShowScrollDownHint] = useState(false);
    const lastScrollYRef = useRef(0);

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

    return {
        scrollViewportHeight,
        setScrollViewportHeight,
        scrollContentHeight,
        setScrollContentHeight,
        showScrollDownHint,
        lastScrollYRef,
        updateScrollHintVisibility,
    };
}

function OrderSummaryItemDetailLine({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <Text className="text-lg font-semibold text-white">
            <Text style={{ color: MUTED_LABEL }}>{label}</Text>
            <Text style={{ color: MUTED_VALUE }}>{children}</Text>
        </Text>
    );
}

function OrderSummaryLineItem({
    orderId,
    item,
}: {
    orderId: number;
    item: OrderItem;
}) {
    const removedNames =
        item.components
            ?.filter((c) => c.quantity_servings === 0)
            .map((c) => c.name)
            .join(", ") ?? "";

    return (
        <View className="flex-row mb-8">
            <Text className="text-xl font-bold mr-2.5 text-white">
                {item.quantity} x
            </Text>

            <View className="flex-1">
                <Text className="text-xl font-semibold text-white">
                    {item.name}
                </Text>

                <View>
                    {item.selections?.map((ruleSelection, ruleSelectionIndex) => {
                        const ruleString = ruleSelection.selections
                            .map((s) => s.name)
                            .join(", ");
                        return (
                            <View
                                key={`${orderId}:${item.order_item_id ?? item.item_id}:${ruleSelection.rule_id ?? "rule"}:${ruleSelection.group_name ?? ""}:${ruleSelectionIndex}`}
                            >
                                <OrderSummaryItemDetailLine
                                    label={`${ruleSelection.group_name}: `}
                                >
                                    {ruleString}
                                </OrderSummaryItemDetailLine>
                            </View>
                        );
                    })}

                    {removedNames.length > 0 && (
                        <View>
                            <OrderSummaryItemDetailLine label="Removed Ingredients: ">
                                {removedNames}
                            </OrderSummaryItemDetailLine>
                        </View>
                    )}

                    {item.comments ? (
                        <OrderSummaryItemDetailLine label="Comments from customer: ">
                            {item.comments}
                        </OrderSummaryItemDetailLine>
                    ) : null}
                </View>
            </View>
        </View>
    );
}

function OrderSummaryBreakdownRow({
    label,
    value,
    valueClassName,
}: {
    label: string;
    value: string;
    valueClassName?: string;
}) {
    return (
        <View className="flex-row justify-between">
            <Text className="text-base text-white opacity-60">{label}</Text>
            <Text className={`text-base text-white ${valueClassName ?? ""}`}>
                {value}
            </Text>
        </View>
    );
}

function OrderSummaryChargeBreakdown({
    finance,
    isPartiallyPaid,
    primaryColor,
}: {
    finance: OrderSummaryFinance;
    isPartiallyPaid: boolean;
    primaryColor: string;
}) {
    const {
        amountCollected,
        collectedSubtotal,
        orderSubtotalCents,
        discountCollected,
        taxCollected,
        estimatedTax,
        serviceFeeCollected,
        tipCollected,
        orderExpectedTotal,
        remainingTotal,
    } = finance;

    const useActualCharges = amountCollected > 0;

    if (orderSubtotalCents <= 0 && amountCollected <= 0) {
        return null;
    }

    return (
        <View className="mt-4 border-t-2 border-[rgba(255,255,255,0.1)] pt-3 gap-1.5">
            <OrderSummaryBreakdownRow
                label="Subtotal"
                value={formatPrice(
                    useActualCharges ? collectedSubtotal : orderSubtotalCents,
                )}
            />

            {discountCollected > 0 && (
                <OrderSummaryBreakdownRow
                    label="Discount"
                    value={"-" + formatPrice(discountCollected)}
                    valueClassName="text-base text-green-400"
                />
            )}

            <OrderSummaryBreakdownRow
                label="Tax (6%)"
                value={formatPrice(
                    useActualCharges ? taxCollected : estimatedTax,
                )}
            />

            {serviceFeeCollected > 0 && (
                <OrderSummaryBreakdownRow
                    label="Service fee"
                    value={formatPrice(serviceFeeCollected)}
                />
            )}

            {tipCollected > 0 && (
                <OrderSummaryBreakdownRow
                    label="Tip"
                    value={formatPrice(tipCollected)}
                />
            )}

            <View className="flex-row justify-between border-t-2 border-[rgba(255,255,255,0.1)] mt-1 pt-2">
                <Text className="text-xl font-bold text-white">Total</Text>
                <Text className="text-xl font-bold text-white">
                    {formatPrice(
                        useActualCharges ? amountCollected : orderExpectedTotal,
                    )}
                </Text>
            </View>

            {isPartiallyPaid && remainingTotal > 0 && (
                <View className="flex-row justify-between">
                    <Text
                        className="text-xl font-bold"
                        style={{ color: primaryColor }}
                    >
                        Remaining
                    </Text>
                    <Text
                        className="text-xl font-bold"
                        style={{ color: primaryColor }}
                    >
                        {formatPrice(remainingTotal)}
                    </Text>
                </View>
            )}
        </View>
    );
}

function OrderSummaryHeader({
    order,
    isUnpaid,
    isHistorical,
    isPaid,
    onOpenInfo,
}: {
    order: Order;
    isUnpaid: boolean;
    isHistorical: boolean;
    isPaid: boolean;
    onOpenInfo: () => void;
}) {
    return (
        <View className="flex-row justify-between items-center">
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

            <Pressable onPress={onOpenInfo}>
                <MoreVert
                    width={24}
                    height={24}
                    strokeWidth={2}
                    color="white"
                />
            </Pressable>
        </View>
    );
}

const BOTTOM_ACTION_ROW_CLASS =
    "py-[18px] px-4 border-2 border-faintWhite rounded-xl h-14 flex-row items-center gap-3 w-full justify-start min-h-[56px]";

function OrderSummaryBottomActionFooter({
    primaryColor,
    primaryTextColor,
    variant,
    isPartiallyPaid,
    onPay,
    onCompleteOrder,
    onLayoutHeight,
}: {
    primaryColor: string;
    primaryTextColor: string;
    variant: "pay" | "complete";
    isPartiallyPaid: boolean;
    onPay: () => void;
    onCompleteOrder: () => void;
    onLayoutHeight: (h: number) => void;
}) {
    return (
        <View
            className="border-t-2 border-[rgba(255,255,255,0.1)] px-5 py-4"
            onLayout={(e) => onLayoutHeight(e.nativeEvent.layout.height)}
        >
            {variant === "pay" ? (
                <AnimatedButton
                    className={BOTTOM_ACTION_ROW_CLASS}
                    style={{
                        backgroundColor: primaryColor,
                        borderWidth: 2,
                        borderColor: "rgba(255,255,255,0.22)",
                    }}
                    onPress={onPay}
                >
                    <CreditCard
                        width={20}
                        height={20}
                        strokeWidth={2}
                        color={primaryTextColor}
                    />
                    <Text
                        className="text-base font-bold"
                        style={{ color: primaryTextColor }}
                    >
                        {isPartiallyPaid ? "Pay rest" : "Pay"}
                    </Text>
                </AnimatedButton>
            ) : (
                <AnimatedButton
                    className={BOTTOM_ACTION_ROW_CLASS}
                    style={{
                        backgroundColor: "rgba(16, 185, 129, 0.18)",
                        borderWidth: 2,
                        borderColor: "rgba(52, 211, 153, 0.85)",
                    }}
                    onPress={onCompleteOrder}
                >
                    <Check
                        width={20}
                        height={20}
                        strokeWidth={2.5}
                        color="rgb(167, 243, 208)"
                    />
                    <Text className="text-base font-bold text-white">
                        Complete order
                    </Text>
                </AnimatedButton>
            )}
        </View>
    );
}

function OrderSummaryScrollDownHintOverlay({
    visible,
    fabBottomOffset,
}: {
    visible: boolean;
    fabBottomOffset: number;
}) {
    if (!visible) {
        return null;
    }
    return (
        <View
            pointerEvents="none"
            className="absolute right-3.5 z-[2] bg-darkerBg p-2 border-2 border-transparent rounded-full opacity-75"
            style={{ bottom: fabBottomOffset, elevation: 0 }}
        >
            <NavArrowDown
                width={25}
                height={25}
                strokeWidth={3}
                color="white"
            />
        </View>
    );
}

const OrderSummary = ({
    order,
    containerMaxHeight,
}: {
    order: Order;
    containerMaxHeight?: number;
}) => {
    const router = useRouter();
    const branding = BrandingStore((state) => state.branding);
    const completeOrder = useOrderStore((s) => s.completeOrder);
    const primaryColor = branding?.primary_color ?? "#6366f1";
    const primaryTextColor = branding?.primary_text ?? "#ffffff";

    const finance = useMemo(() => getOrderSummaryFinance(order), [order]);

    const isPaid = isOrderPaid(order);
    const isPartiallyPaid = order.order_status === 7;
    const isKitchenComplete = order.order_status === 2;
    const isUnpaid = !isPaid;
    const isHistorical = !isToday(new Date(order.time_placed));

    const items = order?.items ?? [];

    const isPosOrder = order.method_id === POS_METHOD_ID;

    const handlePayOrder = useCallback(() => {
        router.push(`/payment?orderId=${order.order_id}` as Href);
    }, [router, order.order_id]);

    const [orderInfoModalOpen, setOrderInfoModalOpen] = useState(false);
    const [headerHeight, setHeaderHeight] = useState(0);
    const [bottomActionFooterHeight, setBottomActionFooterHeight] =
        useState(0);

    const {
        scrollViewportHeight,
        setScrollViewportHeight,
        scrollContentHeight,
        setScrollContentHeight,
        showScrollDownHint,
        lastScrollYRef,
        updateScrollHintVisibility,
    } = useOrderSummaryScrollHint();

    const showPayFooter = isPosOrder && isUnpaid;
    const showCompleteFooter = isPaid && !isKitchenComplete;
    const showBottomActionFooter = showPayFooter || showCompleteFooter;

    const scrollMaxHeight =
        containerMaxHeight && headerHeight
            ? Math.max(
                containerMaxHeight -
                headerHeight -
                (showBottomActionFooter ? bottomActionFooterHeight : 0),
                0,
            )
            : undefined;

    useEffect(() => {
        updateScrollHintVisibility(
            lastScrollYRef.current,
            scrollViewportHeight,
            scrollContentHeight,
        );
    }, [
        scrollContentHeight,
        scrollViewportHeight,
        updateScrollHintVisibility,
        lastScrollYRef,
    ]);

    const openOrderInfo = useCallback(() => {
        setOrderInfoModalOpen(true);
    }, []);

    const fabBottomOffset =
        14 + (showBottomActionFooter ? bottomActionFooterHeight : 0);

    const handleCompleteOrder = useCallback(() => {
        void completeOrder(order.order_id);
    }, [completeOrder, order.order_id]);

    return (
        <View
            className={twMerge(
                "bg-darkerBg rounded-2xl m-5 overflow-hidden border-2 border-[rgba(255,255,255,0.25)] grow-0 shrink min-h-0",
                isKitchenComplete && "opacity-60",
            )}
            style={{
                width: ORDER_SUMMARY_CARD_WIDTH_PX,
                elevation: 10,
                ...(containerMaxHeight
                    ? { maxHeight: containerMaxHeight }
                    : {}),
            }}
        >
            <OrderInfoModal
                order={order}
                open={orderInfoModalOpen}
                setOpen={setOrderInfoModalOpen}
            />
            <Pressable
                onPress={openOrderInfo}
                accessibilityRole="button"
                accessibilityLabel="Order details"
            >
                <View
                    className="p-5 bg-lighterBg"
                    onLayout={(e) =>
                        setHeaderHeight(e.nativeEvent.layout.height)
                    }
                >
                    <OrderSummaryHeader
                        order={order}
                        isUnpaid={isUnpaid}
                        isHistorical={isHistorical}
                        isPaid={isPaid}
                        onOpenInfo={openOrderInfo}
                    />
                </View>
            </Pressable>

            <ScrollView
                className="min-h-0"
                style={
                    scrollMaxHeight ? { maxHeight: scrollMaxHeight } : undefined
                }
                contentContainerClassName="px-5 pt-5 pb-5"
                contentContainerStyle={
                    showScrollDownHint
                        ? {
                            paddingBottom:
                                20 + SCROLL_CONTENT_SCROLL_HINT_INSET,
                        }
                        : undefined
                }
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
                {items.map((item, index) => (
                    <OrderSummaryLineItem
                        key={
                            item.order_item_id ??
                            `${order.order_id}-${item.item_id}-${index}`
                        }
                        orderId={order.order_id}
                        item={item}
                    />
                ))}
                <OrderSummaryChargeBreakdown
                    finance={finance}
                    isPartiallyPaid={isPartiallyPaid}
                    primaryColor={primaryColor}
                />
            </ScrollView>

            {showBottomActionFooter && (
                <OrderSummaryBottomActionFooter
                    primaryColor={primaryColor}
                    primaryTextColor={primaryTextColor}
                    variant={showPayFooter ? "pay" : "complete"}
                    isPartiallyPaid={isPartiallyPaid}
                    onPay={handlePayOrder}
                    onCompleteOrder={handleCompleteOrder}
                    onLayoutHeight={setBottomActionFooterHeight}
                />
            )}

            <OrderSummaryScrollDownHintOverlay
                visible={showScrollDownHint}
                fabBottomOffset={fabBottomOffset}
            />
        </View>
    );
};

export default memo(OrderSummary);
