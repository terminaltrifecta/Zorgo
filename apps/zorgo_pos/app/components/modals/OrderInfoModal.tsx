import { useState } from "react";
import {
    View,
    Text,
    Pressable,
    TextInput,
    ActivityIndicator,
} from "react-native";

import { addJobToQueue } from "@zorgo/native/store/PrinterStore";
import { getOrderMethod, Order, CartStore } from "@zorgo";
import { calculateOrderTotal } from "@zorgo";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import useModalStore from "@zorgo/universal/store/ModalStore";
import { useRouter, Href } from "expo-router";
import { twMerge } from "tailwind-merge";
import { isOrderCompleted, isOrderPaid } from "../../hooks/useOrderSections";
import { format, addMinutes } from "date-fns";
import {
    Printer,
    User,
    SmartphoneDevice,
    Cutlery,
    Clock,
    EditPencil,
    Undo,
    NavArrowLeft,
} from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

// ── Shared icons ──────────────────────────────────────────────────────────────

const icons = {
    person: <User width={24} height={24} strokeWidth={2.5} color="white" />,
    device: <SmartphoneDevice width={24} height={24} strokeWidth={3} color="white" />,
    cutlery: <Cutlery width={24} height={24} strokeWidth={2} color="white" />,
    clock: <Clock width={24} height={24} strokeWidth={2.5} color="white" />,
    edit: <EditPencil width={24} height={24} strokeWidth={2.5} color="white" />,
    printer: <Printer width={24} height={24} strokeWidth={2.5} color="white" />,
    refund: <Undo width={24} height={24} strokeWidth={2.5} color="rgb(248,113,113)" />,
};

// ── Shared sub-components ─────────────────────────────────────────────────────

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
                "flex-row items-center justify-between border-b-2 border-[rgba(255,255,255,0.1)] py-4",
                props.noBorder && "border-b-0",
            )}>
            <View className="flex-row items-center gap-3 opacity-75">
                {props.icon}
                <Text className="text-xl font-bold text-white">{props.label}</Text>
            </View>
            <Text className="text-xl font-bold text-white">{props.value}</Text>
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
            className="rounded-xl px-4 flex-row items-center"
            innerStyle={{
                backgroundColor: props.destructive
                    ? "rgba(239,68,68,0.15)"
                    : "rgba(255,255,255,0.1)",
                borderWidth: 2,
                borderColor: props.destructive
                    ? "rgba(239,68,68,0.35)"
                    : "rgba(255,255,255,0.15)",
                ...(props.height ? { height: props.height } : {}),
            }}
            onPress={props.onPress}>
            <View className="mr-2">{props.icon}</View>
            <Text
                className={twMerge(
                    "text-xl font-bold",
                    props.destructive ? "text-red-400" : "text-white",
                )}>
                {props.label}
            </Text>
        </AnimatedButton>
    );
}

function DetailedPriceBreakdown({ order }: { order: Order }) {
    const subtotal = order.subtotal ?? calculateOrderTotal(order);
    const discount = order.discount || 0;
    const tax = order.tax || 0;
    const serviceFee = order.service_fee || 0;
    const tips =
        order.charges?.reduce((acc, charge) => acc + (charge.tip || 0), 0) || 0;
    const total = order.total || 0;
    const amountPaid =
        order.charges?.reduce((acc, charge) => acc + (charge.total || 0), 0) || 0;
    const remaining = total - amountPaid;

    return (
        <View className="gap-3">
            <View className="flex-row justify-between opacity-75">
                <Text className="text-xl font-bold text-white">Subtotal</Text>
                <Text className="text-xl font-bold text-white">{formatPrice(subtotal)}</Text>
            </View>

            {discount > 0 && (
                <View className="flex-row justify-between">
                    <Text className="text-xl font-bold text-white opacity-75">Discount</Text>
                    <Text className="text-xl font-bold text-red-400">
                        -{formatPrice(discount)}
                    </Text>
                </View>
            )}

            {serviceFee > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-xl font-bold text-white">Service Fee</Text>
                    <Text className="text-xl font-bold text-white">{formatPrice(serviceFee)}</Text>
                </View>
            )}

            <View className="flex-row justify-between opacity-75">
                <Text className="text-xl font-bold text-white">Tax</Text>
                <Text className="text-xl font-bold text-white">{formatPrice(tax)}</Text>
            </View>

            {tips > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-xl font-bold text-white">Tip</Text>
                    <Text className="text-xl font-bold text-white">{formatPrice(tips)}</Text>
                </View>
            )}

            <View className="flex-row justify-between mt-2 pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                <Text className="text-2xl font-bold text-white">Total</Text>
                <Text className="text-2xl font-bold text-white">{formatPrice(total)}</Text>
            </View>

            {amountPaid > 0 && (
                <View className="flex-row justify-between opacity-75 mt-2">
                    <Text className="text-xl font-bold text-white">Amount Paid</Text>
                    <Text className="text-xl font-bold text-white">{formatPrice(amountPaid)}</Text>
                </View>
            )}

            {amountPaid > 0 && remaining > 0 && (
                <View className="flex-row justify-between mt-2 pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                    <Text className="text-2xl font-bold text-white">Remaining</Text>
                    <Text className="text-2xl font-bold text-white">{formatPrice(remaining)}</Text>
                </View>
            )}
        </View>
    );
}

// ── OrderInfoContent ──────────────────────────────────────────────────────────

export function OrderInfoContent({ order }: { order: Order }) {
    const router = useRouter();
    const { close, openModal } = useModalStore();

    const completed = isOrderCompleted(order);
    const paid = isOrderPaid(order);
    const isActiveOrder = !completed;

    const [headerRowHeight, setHeaderRowHeight] = useState(0);
    const contentHeight = headerRowHeight > 0 ? Math.round(headerRowHeight * 0.7) : undefined;

    const handleModifyOrder = () => {
        CartStore.getState().startEdit(order);
        close();
        router.push("/menu" as Href);
    };

    const handleOpenRefund = () => {
        openModal({ type: "ORDER_REFUND", props: { order }, displayStyle: "dialog" });
    };

    return (
        <View className="flex flex-col w-full h-full">
            {/* Header */}
            <View
                className="bg-lighterBg px-8 flex flex-row items-center gap-4 h-1/6"
                onLayout={(e) => setHeaderRowHeight(e.nativeEvent.layout.height)}>
                <View style={{ flex: 1, height: contentHeight, justifyContent: "center" }}>
                    <Text className="text-3xl font-bold text-white">
                        Order #{order.order_id}
                    </Text>
                </View>

                <OrderDetailHeaderButton
                    onPress={() =>
                        addJobToQueue({
                            payload: { data: { type: "order", body: order } },
                            source: "manual",
                            requestedStyle: "customer",
                        })
                    }
                    icon={icons.printer}
                    label="Print"
                    height={contentHeight}
                />

                <OrderDetailHeaderButton
                    onPress={handleModifyOrder}
                    icon={icons.edit}
                    label="Modify Order"
                    height={contentHeight}
                />

                {paid && (
                    <OrderDetailHeaderButton
                        onPress={handleOpenRefund}
                        icon={icons.refund}
                        label="Issue Refund"
                        height={contentHeight}
                        destructive
                    />
                )}
            </View>

            {/* Body */}
            <View className="p-8 flex-row gap-8" style={{ flex: 4 }}>
                {/* Left: Order Details */}
                <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)]">
                    <Text className="text-2xl font-bold text-white mb-4">Order Info</Text>
                    <OrderDetail
                        label={isActiveOrder ? "Due Time" : "Ordered Time"}
                        icon={icons.clock}
                        value={
                            (isActiveOrder
                                ? format(addMinutes(order.time_placed, 20), "h:mm a")
                                : format(order.time_placed, "MM/d/yy h:mm a")) +
                            " (" +
                            (isActiveOrder ? "Active" : "Past") +
                            ")"
                        }
                    />
                    <OrderDetail
                        label="Customer"
                        icon={icons.person}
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
                        icon={icons.device}
                        value={getOrderMethod(order.method_id)}
                    />
                    <OrderDetail
                        label="Dining Destination"
                        icon={icons.cutlery}
                        value={order.type_id === 1 ? "Dine In" : "To Go"}
                        noBorder
                    />
                </View>

                {/* Right: Price Breakdown */}
                <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)]">
                    <Text className="text-2xl font-bold text-white mb-4">Price Breakdown</Text>
                    <DetailedPriceBreakdown order={order} />
                </View>
            </View>
        </View>
    );
}

// ── RefundContent ─────────────────────────────────────────────────────────────

export function RefundContent({ order }: { order: Order }) {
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
            <View className="flex-1 items-center justify-center gap-6 p-8">
                <View className="bg-green-500/20 border-2 border-green-500/40 rounded-2xl p-8 items-center gap-4 w-full max-w-md">
                    <Text className="text-3xl font-bold text-green-400">Refund Issued</Text>
                    <Text className="text-xl text-white opacity-75 text-center">
                        {successMessage}
                    </Text>
                </View>
                <Pressable onPress={goBack} className="flex-row items-center gap-2 opacity-75">
                    <NavArrowLeft width={20} height={20} strokeWidth={2.5} color="white" />
                    <Text className="text-xl font-bold text-white">Back to Order</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View className="flex-1 flex-col">
            {/* Header */}
            <View className="bg-lighterBg px-8 flex-row items-center gap-3 h-1/6">
                <Pressable onPress={goBack} className="opacity-75 mr-1">
                    <NavArrowLeft width={24} height={24} strokeWidth={2.5} color="white" />
                </Pressable>
                <Text className="text-3xl font-bold text-white">Issue Refund</Text>
                <Text className="text-xl text-white opacity-50">— Order #{order.order_id}</Text>
            </View>

            {/* Body */}
            <View className="flex-1 p-8 gap-6">
                <View className="flex-row gap-6 flex-1">
                    {/* Full refund */}
                    <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)] gap-4 justify-between">
                        <View className="gap-2">
                            <Text className="text-xl font-bold text-white">Full Refund</Text>
                            <Text className="text-lg text-white opacity-60">
                                Return the full charged amount to the original payment method.
                            </Text>
                            <Text className="text-2xl font-bold text-white mt-2">
                                {formatPrice(maxRefundable)}
                            </Text>
                        </View>
                        <View style={loading ? { opacity: 0.5 } : undefined}>
                            <AnimatedButton
                                className="rounded-xl"
                                innerStyle={{
                                    backgroundColor: "rgba(239,68,68,0.15)",
                                    borderWidth: 2,
                                    borderColor: "rgba(239,68,68,0.35)",
                                    paddingVertical: 14,
                                    alignItems: "center",
                                }}
                                onPress={loading ? undefined : () => executeRefund()}>
                                {loading ? (
                                    <ActivityIndicator color="rgb(248,113,113)" />
                                ) : (
                                    <Text className="text-xl font-bold text-red-400">
                                        Refund {formatPrice(maxRefundable)}
                                    </Text>
                                )}
                            </AnimatedButton>
                        </View>
                    </View>

                    {/* Custom refund */}
                    <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)] gap-4 justify-between">
                        <View className="gap-2">
                            <Text className="text-xl font-bold text-white">Custom Amount</Text>
                            <Text className="text-lg text-white opacity-60">
                                Refund a specific amount, up to {formatPrice(maxRefundable)}.
                            </Text>
                        </View>
                        <View className="gap-3">
                            <View className="flex-row items-center bg-[rgba(255,255,255,0.07)] rounded-xl border-2 border-[rgba(255,255,255,0.12)] px-4 py-3 gap-2">
                                <Text className="text-2xl font-bold text-white opacity-50">$</Text>
                                <TextInput
                                    className="flex-1 text-2xl font-bold text-white"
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
                                    className="rounded-xl"
                                    innerStyle={{
                                        backgroundColor: customCents
                                            ? "rgba(239,68,68,0.15)"
                                            : "rgba(255,255,255,0.05)",
                                        borderWidth: 2,
                                        borderColor: customCents
                                            ? "rgba(239,68,68,0.35)"
                                            : "rgba(255,255,255,0.1)",
                                        paddingVertical: 14,
                                        alignItems: "center",
                                    }}
                                    onPress={loading || !customCents ? undefined : handleCustomRefund}>
                                    {loading ? (
                                        <ActivityIndicator color="rgb(248,113,113)" />
                                    ) : (
                                        <Text
                                            className={twMerge(
                                                "text-xl font-bold",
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
