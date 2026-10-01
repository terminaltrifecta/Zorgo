import { useState } from "react";
import {
    View,
    Text,
    Pressable,
    TextInput,
    ActivityIndicator,
} from "react-native";

import { printKitchenTicket, printCustomerReceipt, } from "@zorgo/native/store/PrinterStore";
import { getOrderDueTime, getOrderMethod, getOrderType, getTableDisplay, Order, MenuStore, aggergateCharges } from "@zorgo";
import { formatDueTime } from "@zorgo/universal/utils/orderUtils";
import useTableStore from "@zorgo/universal/store/TableStore";
import { calculateOrderSubtotal } from "@zorgo/universal/utils/priceUtils";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import useModalStore from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { isOrderActive, isOrderCancelled, isOrderCompleted, isOrderPaid } from "../../hooks/useOrderFilters";
import { format, addMinutes, differenceInMinutes } from "date-fns";
import {
    RESCHEDULE_STEPS_MINUTES,
    canShiftBy,
    formatShift,
    rescheduleStartTime,
} from "../../../lib/rescheduleTime";
import {
    Printer,
    User,
    SmartphoneDevice,
    Cutlery,
    Clock,
    Undo,
    NavArrowLeft,
    Trash,
    Table,
    MapPin,
    Minus,
    Plus,
} from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { openConfirmationModal } from "../ModalMounter";

// ── Shared sub-components ─────────────────────────────────────────────────────

/**
 * Modals are opened with the order as it was at tap time. Read the store's copy
 * instead, so a reschedule, refund, or realtime update shows up without reopening.
 */
function useLiveOrder(snapshot: Order): Order {
    return useOrderStore((s) => s.orders.find((o) => o.order_id === snapshot.order_id)) ?? snapshot;
}

interface OrderDetailProps {
    label: string;
    icon: React.ReactNode;
    value: string;
    noBorder?: boolean;
}

function OrderDetail(props: OrderDetailProps) {
    return (
        <View
            className={twMerge(
                "flex-row items-start justify-between border-b-2 border-[rgba(255,255,255,0.1)] gap-2 py-2 md:py-4",
                props.noBorder && "border-b-0",
            )}>
            <View className="flex-row items-center gap-3 opacity-75">
                {props.icon}
                <Text className="text-base md:text-xl font-bold text-white">{props.label}</Text>
            </View>

            <Text className="text-base md:text-xl font-bold text-white text-wrap overflow-hidden flex-1">{props.value}</Text>
        </View>
    );
}

function OrderDetailHeaderButton(props: {
    onPress: () => void;
    icon: React.ReactNode;
    label: string;
    height?: number;
    destructive?: boolean;
}) {
    return (
        <AnimatedButton
            className={twMerge(
                "rounded-xl px-3 md:px-4 flex-row items-center border-2",
                props.destructive ? "bg-red-500/15 border-red-500/35" : "bg-white/10 border-white/15",
            )}
            innerStyle={props.height ? { height: props.height } : undefined}
            onPress={props.onPress}>
            <View className="mr-2">{props.icon}</View>
            <Text
                className={twMerge(
                    "text-base md:text-xl font-bold",
                    props.destructive ? "text-red-400" : "text-white",
                )}>
                {props.label}
            </Text>
        </AnimatedButton>
    );
}

function DetailedPriceBreakdown({ order }: { order: Order }) {
    const subtotal = order.subtotal ?? calculateOrderSubtotal({ order });
    const discount = order.discount || 0;
    const tax = order.tax || 0;
    const serviceFee = order.service_fee || 0;
    const deliveryFee = order.delivery_fee || 0;
    const aggregated = aggergateCharges(order.charges ?? []);
    const tips = aggregated.tip || 0;
    const total = order.total || 0;
    const amountPaid = aggregated.total;
    const remaining = total - amountPaid;

    return (
        <View className="gap-2 md:gap-3">
            <View className="flex-row justify-between opacity-75">
                <Text className="text-base md:text-xl font-bold text-white">Subtotal</Text>
                <Text className="text-base md:text-xl font-bold text-white">{formatPrice(subtotal)}</Text>
            </View>

            {discount > 0 && (
                <View className="flex-row justify-between">
                    <Text className="text-base md:text-xl font-bold text-white opacity-75">Discount</Text>
                    <Text className="text-base md:text-xl font-bold text-red-400">
                        -{formatPrice(discount)}
                    </Text>
                </View>
            )}

            {serviceFee > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-base md:text-xl font-bold text-white">Service Fee</Text>
                    <Text className="text-base md:text-xl font-bold text-white">{formatPrice(serviceFee)}</Text>
                </View>
            )}

            {deliveryFee > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-base md:text-xl font-bold text-white">Delivery Fee</Text>
                    <Text className="text-base md:text-xl font-bold text-white">{formatPrice(deliveryFee)}</Text>
                </View>
            )}

            <View className="flex-row justify-between opacity-75">
                <Text className="text-base md:text-xl font-bold text-white">Tax</Text>
                <Text className="text-base md:text-xl font-bold text-white">{formatPrice(tax)}</Text>
            </View>

            {tips > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-base md:text-xl font-bold text-white">Tip</Text>
                    <Text className="text-base md:text-xl font-bold text-white">{formatPrice(tips)}</Text>
                </View>
            )}

            <View className="flex-row justify-between mt-1 pt-2 md:mt-2 md:pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                <Text className="text-lg md:text-2xl font-bold text-white">Total</Text>
                <Text className="text-lg md:text-2xl font-bold text-white">{formatPrice(total)}</Text>
            </View>

            {amountPaid > 0 && (
                <View className="flex-row justify-between opacity-75 mt-1 md:mt-2">
                    <Text className="text-base md:text-xl font-bold text-white">Amount Paid</Text>
                    <Text className="text-base md:text-xl font-bold text-white">{formatPrice(amountPaid)}</Text>
                </View>
            )}

            {amountPaid > 0 && remaining > 0 && (
                <View className="flex-row justify-between mt-1 pt-2 md:mt-2 md:pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                    <Text className="text-lg md:text-2xl font-bold text-white">Remaining</Text>
                    <Text className="text-lg md:text-2xl font-bold text-white">{formatPrice(remaining)}</Text>
                </View>
            )}
        </View>
    );
}

// ── OrderInfoContent ──────────────────────────────────────────────────────────

export function OrderInfoContent({ order: snapshot }: { order: Order }) {
    const order = useLiveOrder(snapshot);
    const { openModal } = useModalStore();
    const voidOrder = useOrderStore((state) => state.voidOrder);
    const tables = useTableStore((s) => s.tables);
    const tableDisplay = getTableDisplay(order.table_number, tables);
    const deliveryMinutes = MenuStore(
        (s) => s.franchiseDeliveryConfig.delivery_minutes,
    );

    const completed = isOrderCompleted(order);
    const cancelled = isOrderCancelled(order);
    const paid = isOrderPaid(order);
    const isActiveOrder = isOrderActive(order);

    const hasSettledCharges = (order.charges ?? []).some(
        (c) => Number(c.charge_status) === 1,
    );
    const canVoid = !cancelled && !completed && !hasSettledCharges;

    const [headerRowHeight, setHeaderRowHeight] = useState(0);
    const contentHeight = headerRowHeight > 0 ? Math.round(headerRowHeight * 0.7) : undefined;

    const handleOpenRefund = () => {
        openModal({ type: "ORDER_REFUND", props: { order }, displayStyle: "dialog" });
    };

    const handleEditTime = () => {
        openModal({ type: "ORDER_TIME_EDIT", props: { order }, displayStyle: "dialog" });
    };

    const handleVoidOrder = () => {
        openConfirmationModal({
            header: "Void Order?",
            subtitle: `Order #${order.order_id}`,
            description: "This order will be marked as cancelled and removed from the active queue. This cannot be undone.",
            confirm: {
                handle: () => { voidOrder(order.order_id).catch(() => {}); },
                text: "Void Order",
                variant: "destructive",
                dismissMode: "close",
            },
            reject: {
                handle: () => {},
                text: "Never mind",
                dismissMode: "back",
            },
        });
    };

    return (
        <View className="flex flex-col w-full h-full">
            {/* Header */}
            <View
                className="bg-lighterBg px-4 md:px-8 flex flex-row items-center gap-4 h-1/6"
                onLayout={(e) => setHeaderRowHeight(e.nativeEvent.layout.height)}>
                <View style={{ flex: 1, height: contentHeight, justifyContent: "center" }}>
                    <Text className="text-xl md:text-3xl font-bold text-white">
                        Order #{order.order_id}
                    </Text>
                </View>

                <OrderDetailHeaderButton
                    onPress={() => printCustomerReceipt(order)}
                    icon={<Printer width={24} height={24} strokeWidth={2.5} color="white" />}
                    label="Customer"
                    height={contentHeight}
                />
                <OrderDetailHeaderButton
                    onPress={() => printKitchenTicket(order)}
                    icon={<Printer width={24} height={24} strokeWidth={2.5} color="white" />}
                    label="Kitchen"
                    height={contentHeight}
                />

                {isActiveOrder && (
                    <OrderDetailHeaderButton
                        onPress={handleEditTime}
                        icon={<Clock width={24} height={24} strokeWidth={2.5} color="white" />}
                        label="Edit Time"
                        height={contentHeight}
                    />
                )}

                {paid && (
                    <OrderDetailHeaderButton
                        onPress={handleOpenRefund}
                        icon={<Undo width={24} height={24} strokeWidth={2.5} color="rgb(248,113,113)" />}
                        label="Issue Refund"
                        height={contentHeight}
                        destructive
                    />
                )}

                {canVoid && (
                    <OrderDetailHeaderButton
                        onPress={handleVoidOrder}
                        icon={<Trash width={24} height={24} strokeWidth={2.5} color="rgb(248,113,113)" />}
                        label="Void Order"
                        height={contentHeight}
                        destructive
                    />
                )}
            </View>

            {/* Body */}
            <View className="p-4 md:p-8 flex-row gap-4 md:gap-8" style={{ flex: 4 }}>
                {/* Left: Order Details */}
                <View className="flex-1 bg-lighterBg rounded-xl p-3 md:p-6 border-2 border-[rgba(255,255,255,0.05)]">
                    <Text className="text-lg md:text-2xl font-bold text-white mb-2 md:mb-4">Order Info</Text>
                    <OrderDetail
                        label={isActiveOrder ? "Due Time" : "Ordered Time"}
                        icon={<Clock width={24} height={24} strokeWidth={2.5} color="white" />}
                        value={
                            isActiveOrder
                                ? formatDueTime(getOrderDueTime(order, deliveryMinutes))
                                : format(order.time_placed, "MM/d/yy h:mm a")
                        }
                    />
                    <OrderDetail
                        label="Customer"
                        icon={<User width={24} height={24} strokeWidth={2.5} color="white" />}
                        value={
                            order.customer?.first_name +
                            " " +
                            order.customer?.last_name +
                            (order.customer?.phone
                                ? " - " +
                                order.customer?.phone?.replace(
                                    /(\d{3})(\d{3})(\d{4})/,
                                    "($1) $2-$3",
                                )
                                : "")
                        }
                    />
                    <OrderDetail
                        label="Order Method"
                        icon={<SmartphoneDevice width={24} height={24} strokeWidth={3} color="white" />}
                        value={getOrderMethod(order.method_id)}
                    />
                    <OrderDetail
                        label="Dining Destination"
                        icon={<Cutlery width={24} height={24} strokeWidth={2} color="white" />}
                        value={getOrderType(order.type_id)}
                        noBorder={!tableDisplay && !order.delivery_address}
                    />
                    {!!order.delivery_address && (
                        <OrderDetail
                            label="Deliver To"
                            icon={<MapPin width={24} height={24} strokeWidth={2} color="white" />}
                            value={order.delivery_address}
                            noBorder
                        />
                    )}
                    {tableDisplay && (
                        <OrderDetail
                            label="Table"
                            icon={<Table width={24} height={24} strokeWidth={2} color="white" />}
                            value={tableDisplay}
                            noBorder
                        />
                    )}
                </View>

                {/* Right: Price Breakdown */}
                <View className="flex-1 bg-lighterBg rounded-xl p-3 md:p-6 border-2 border-[rgba(255,255,255,0.05)]">
                    <Text className="text-lg md:text-2xl font-bold text-white mb-2 md:mb-4">Price Breakdown</Text>
                    <DetailedPriceBreakdown order={order} />
                </View>
            </View>
        </View>
    );
}

// ── RefundContent ─────────────────────────────────────────────────────────────

export function RefundContent({ order: snapshot }: { order: Order }) {
    const order = useLiveOrder(snapshot);
    const refundOrder = useOrderStore((state) => state.refundOrder);
    const { goBack } = useModalStore();
    const maxRefundable = order.total || 0;

    const [customAmount, setCustomAmount] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const executeRefund = async (amount?: number) => {
        setError(null);
        setLoading(true);
        try {
            const result = await refundOrder(order.order_id, amount);
            setSuccessMessage(result.message);
        } catch (e: any) {
            setError(e.message ?? "Refund failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleCustomRefund = () => {
        const dollars = parseFloat(customAmount);
        if (isNaN(dollars) || dollars <= 0) {
            setError("Enter a valid amount.");
            return;
        }
        const cents = Math.round(dollars * 100);
        if (cents > maxRefundable) {
            setError(`Amount cannot exceed ${formatPrice(maxRefundable)}.`);
            return;
        }
        executeRefund(cents);
    };

    const customDollars = parseFloat(customAmount);
    const customCents = !isNaN(customDollars) && customDollars > 0
        ? Math.round(customDollars * 100)
        : null;

    if (successMessage) {
        return (
            <View className="flex-1 items-center justify-center gap-4 md:gap-6 p-4 md:p-8">
                <View className="bg-green-500/20 border-2 border-green-500/40 rounded-2xl p-4 md:p-8 items-center gap-2 md:gap-4 w-full max-w-md">
                    <Text className="text-xl md:text-3xl font-bold text-green-400">Refund Issued</Text>
                    <Text className="text-base md:text-xl text-white opacity-75 text-center">
                        {successMessage}
                    </Text>
                </View>
                <Pressable onPress={goBack} className="flex-row items-center gap-2 opacity-75">
                    <NavArrowLeft width={20} height={20} strokeWidth={2.5} color="white" />
                    <Text className="text-base md:text-xl font-bold text-white">Back to Order</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View className="flex-1 flex-col">
            {/* Header */}
            <View className="bg-lighterBg px-4 md:px-8 flex-row items-center gap-3 h-1/6">
                <Pressable onPress={goBack} className="opacity-75 mr-1">
                    <NavArrowLeft width={24} height={24} strokeWidth={2.5} color="white" />
                </Pressable>
                <Text className="text-xl md:text-3xl font-bold text-white">Issue Refund</Text>
                <Text className="text-base md:text-xl text-white opacity-50">— Order #{order.order_id}</Text>
            </View>

            {/* Body */}
            <View className="flex-1 p-4 md:p-8 gap-4 md:gap-6">
                <View className="flex-row gap-4 md:gap-6 flex-1">
                    {/* Full refund */}
                    <View className="flex-1 bg-lighterBg rounded-xl p-3 md:p-6 border-2 border-[rgba(255,255,255,0.05)] gap-2 md:gap-4 justify-between">
                        <View className="gap-1 md:gap-2">
                            <Text className="text-base md:text-xl font-bold text-white">Full Refund</Text>
                            <Text className="text-sm md:text-lg text-white opacity-60">
                                Return the full charged amount to the original payment method.
                            </Text>
                            <Text className="text-lg md:text-2xl font-bold text-white mt-1 md:mt-2">
                                {formatPrice(maxRefundable)}
                            </Text>
                        </View>
                        <View style={loading ? { opacity: 0.5 } : undefined}>
                            <AnimatedButton
                                className="rounded-xl bg-red-500/15 border-2 border-red-500/35 py-3.5 items-center"
                                onPress={loading ? undefined : () => executeRefund()}>
                                {loading ? (
                                    <ActivityIndicator color="rgb(248,113,113)" />
                                ) : (
                                    <Text className="text-base md:text-xl font-bold text-red-400">
                                        Refund {formatPrice(maxRefundable)}
                                    </Text>
                                )}
                            </AnimatedButton>
                        </View>
                    </View>

                    {/* Custom refund */}
                    <View className="flex-1 bg-lighterBg rounded-xl p-3 md:p-6 border-2 border-[rgba(255,255,255,0.05)] gap-2 md:gap-4 justify-between">
                        <View className="gap-1 md:gap-2">
                            <Text className="text-base md:text-xl font-bold text-white">Custom Amount</Text>
                            <Text className="text-sm md:text-lg text-white opacity-60">
                                Refund a specific amount, up to {formatPrice(maxRefundable)}.
                            </Text>
                        </View>
                        <View className="gap-2 md:gap-3">
                            <View className="flex-row items-center bg-[rgba(255,255,255,0.07)] rounded-xl border-2 border-[rgba(255,255,255,0.12)] px-4 py-3 gap-2">
                                <Text className="text-lg md:text-2xl font-bold text-white opacity-50">$</Text>
                                <TextInput
                                    className="flex-1 text-lg md:text-2xl font-bold text-white"
                                    placeholder="0.00"
                                    placeholderTextColor="rgba(255,255,255,0.3)"
                                    keyboardType="decimal-pad"
                                    value={customAmount}
                                    onChangeText={(t) => {
                                        setError(null);
                                        setCustomAmount(t);
                                    }}
                                    editable={!loading}
                                />
                            </View>
                            <View style={loading || !customCents ? { opacity: 0.5 } : undefined}>
                                <AnimatedButton
                                    className={twMerge(
                                        "rounded-xl border-2 py-3.5 items-center",
                                        customCents ? "bg-red-500/15 border-red-500/35" : "bg-white/5 border-white/10",
                                    )}
                                    onPress={loading || !customCents ? undefined : handleCustomRefund}>
                                    {loading ? (
                                        <ActivityIndicator color="rgb(248,113,113)" />
                                    ) : (
                                        <Text
                                            className={twMerge(
                                                "text-base md:text-xl font-bold",
                                                customCents ? "text-red-400" : "text-white opacity-30",
                                            )}>
                                            {customCents ? `Refund ${formatPrice(customCents)}` : "Refund Amount"}
                                        </Text>
                                    )}
                                </AnimatedButton>
                            </View>
                        </View>
                    </View>
                </View>

                {error && (
                    <View className="bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-3">
                        <Text className="text-lg font-semibold text-red-400">{error}</Text>
                    </View>
                )}
            </View>
        </View>
    );
}

// ── TimeEditContent ───────────────────────────────────────────────────────────

export function TimeEditContent({ order: snapshot }: { order: Order }) {
    const order = useLiveOrder(snapshot);
    const rescheduleOrder = useOrderStore((state) => state.rescheduleOrder);
    const { goBack } = useModalStore();
    const deliveryMinutes = MenuStore(
        (s) => s.franchiseDeliveryConfig.delivery_minutes,
    );

    const currentDue = getOrderDueTime(order, deliveryMinutes);
    const now = new Date();
    const [workingTime, setWorkingTime] = useState<Date>(() => rescheduleStartTime(currentDue, now));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const shift = differenceInMinutes(workingTime, currentDue);

    const handleSave = async () => {
        setError(null);
        setLoading(true);
        try {
            await rescheduleOrder(order.order_id, workingTime);
            goBack();
        } catch (e: any) {
            setError(e.message ?? "Could not update the order time. Please try again.");
            setLoading(false);
        }
    };

    return (
        <View className="flex-1 flex-col">
            {/* Header */}
            <View className="bg-lighterBg px-4 md:px-8 flex-row items-center gap-3 h-1/6">
                <Pressable onPress={goBack} className="opacity-75 mr-1">
                    <NavArrowLeft width={24} height={24} strokeWidth={2.5} color="white" />
                </Pressable>
                <Text className="text-xl md:text-3xl font-bold text-white">Edit Time</Text>
                <Text className="text-base md:text-xl text-white opacity-50">— Order #{order.order_id}</Text>
            </View>

            {/* Body */}
            <View className="flex-1 items-center justify-center gap-6 p-4 md:p-8">
                <Text className="text-base md:text-xl text-white opacity-60">
                    Currently due {formatDueTime(currentDue)}
                </Text>

                <View className="items-center gap-2">
                    <Text className="text-4xl md:text-6xl font-bold text-white">
                        {formatDueTime(workingTime)}
                    </Text>
                    <Text
                        className={twMerge(
                            "text-lg md:text-2xl font-semibold",
                            shift === 0 ? "text-white opacity-50" : "text-white",
                        )}>
                        {formatShift(shift)}
                    </Text>
                </View>

                <View className="flex-row gap-3">
                    {RESCHEDULE_STEPS_MINUTES.map((step) => {
                        const next = addMinutes(workingTime, step);
                        const disabled = loading || !canShiftBy(workingTime, step, now);
                        return (
                            <View key={step} style={disabled ? { opacity: 0.3 } : undefined}>
                                <AnimatedButton
                                    className="rounded-xl bg-white/10 border-2 border-white/15 px-6 py-4 flex-row items-center gap-1"
                                    onPress={disabled ? undefined : () => setWorkingTime(next)}>
                                    {step < 0 ? (
                                        <Minus width={20} height={20} strokeWidth={2.5} color="white" />
                                    ) : (
                                        <Plus width={20} height={20} strokeWidth={2.5} color="white" />
                                    )}
                                    <Text className="text-lg md:text-2xl font-bold text-white">
                                        {Math.abs(step)}
                                    </Text>
                                </AnimatedButton>
                            </View>
                        );
                    })}
                </View>

                {error && (
                    <View className="bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-3">
                        <Text className="text-lg font-semibold text-red-400">{error}</Text>
                    </View>
                )}

                <View className="items-center gap-2">
                    <View style={loading || shift === 0 ? { opacity: 0.5 } : undefined}>
                        <AnimatedButton
                            className="rounded-xl bg-primary border-2 border-white/15 py-4 px-10 items-center"
                            onPress={loading || shift === 0 ? undefined : handleSave}>
                            {loading ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <Text className="text-lg md:text-2xl font-bold text-primaryText">Save New Time</Text>
                            )}
                        </AnimatedButton>
                    </View>
                    {!!order.customer?.email && (
                        <Text className="text-base text-white opacity-50">
                            The customer is emailed the new time.
                        </Text>
                    )}
                </View>
            </View>
        </View>
    );
}
