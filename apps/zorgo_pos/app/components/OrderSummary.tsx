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
import { format, addMinutes, differenceInMinutes } from "date-fns";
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
import ConfirmActionModal from "./modals/ConfirmActionModal";

const POS_METHOD_ID = 3;
const SCROLL_BOTTOM_THRESHOLD_PX = 24;

const OrderSummary = ({
    order,
    containerMaxHeight,
}: {
    order: Order;
    containerMaxHeight?: number;
}) => {
    const router = useRouter();
    const branding = BrandingStore((state) => state.branding);

    const selectedDate = useOrderStore((state) => state.startDate);

    const isActiveOrder = order.order_status !== 2; // && !selectedDate;
    const isPastOrder = order.order_status === 2;

    const completeOrder = useOrderStore((state) => state.completeOrder);

    // Be defensive: persisted/partial orders may not have these arrays yet.
    const items = order?.items ?? [];

    // Determine if this is an unpaid POS order
    const isPosOrder = order.method_id === POS_METHOD_ID;
    const isUnpaid = order.order_status === 1;
    const isLate =
        isActiveOrder &&
        differenceInMinutes(new Date(), order.time_placed) > 20;

    const charges = order?.charges ?? [];

    const total = charges.reduce((sum, c) => sum + (c.total || 0), 0);

    const handlePayOrder = () => {
        router.push(`/payment?orderId=${order.order_id}` as Href);
    };

    const [orderInfoModalOpen, setOrderInfoModalOpen] = useState(false);
    const [confirmActionModalOpen, setConfirmActionModalOpen] = useState(false);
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

    return (
        <View
            className={twMerge(
                "bg-darkerBg rounded-2xl m-5 overflow-hidden border-2 border-[rgba(255,255,255,0.25)]",
                isPastOrder && "opacity-75",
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
            <ConfirmActionModal
                title={`Complete Order #${order.order_id}?`}
                open={confirmActionModalOpen}
                setOpen={setConfirmActionModalOpen}
                onConfirm={() => completeOrder(order.order_id)}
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

                        {isActiveOrder && (
                            <Text className="text-white text-xl opacity-75">
                                Due at{" "}
                                {format(
                                    addMinutes(order.time_placed, 20),
                                    "h:mm a",
                                )}
                            </Text>
                        )}

                        {isPastOrder && (
                            <>
                                <Text className="text-white text-xl opacity-75 text-wrap">
                                    Ordered at{" "}
                                    {format(
                                        order.time_placed as Date,
                                        "MM/d/yy h:mm a",
                                    )}
                                </Text>
                            </>
                        )}
                    </View>

                    {/* right side: order type and id */}
                    <Pressable onPress={() => setOrderInfoModalOpen(true)}>
                        <MoreVert
                            width={24}
                            height={24}
                            strokeWidth={2}
                            color="white"
                        />
                    </Pressable>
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
                {/* the tip */}
                {charges.reduce(
                    (sum: number, charge: any) => sum + (charge.tip || 0),
                    0,
                ) > 0 && (
                        <Text className="text-xl font-bold mr-2.5 text-white mb-1">
                            {"Tip: $" +
                                (
                                    charges.reduce(
                                        (sum: number, charge: any) =>
                                            sum + (charge.tip || 0),
                                        0,
                                    ) / 100
                                ).toFixed(2)}
                        </Text>
                    )}
                <Text className="text-2xl font-bold text-white">
                    {"$" + (Number(total) / 100).toFixed(2)}
                </Text>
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
            ) : (
                isActiveOrder && (
                    <Pressable
                        style={styles.scrollDownHint}
                        className="bg-darkerBg p-2 border-2 border-faintWhite rounded-full"
                        onPress={() => setConfirmActionModalOpen(true)}
                    >
                        <Check
                            width={25}
                            height={25}
                            strokeWidth={3}
                            color="white"
                        />
                    </Pressable>
                )
            )}
        </View>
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
