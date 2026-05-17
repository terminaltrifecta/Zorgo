import { useState } from "react";
import { View, Text, Pressable, Modal } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { addJobToQueue } from "@zorgo/native/store/PrinterStore";
import {
    getOrderMethod,
    Order,
    CartStore,
    PrintRequest,
} from "@zorgo";
import { calculateOrderTotal } from "@zorgo";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import { useRouter, Href } from "expo-router";
import { twMerge } from "tailwind-merge";
import { format, addMinutes } from "date-fns";
import {
    Printer,
    User,
    Phone,
    SmartphoneDevice,
    Cutlery,
    Clock,
    EditPencil,
} from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface OrderDetailProps {
    label: string;
    icon: React.ReactNode;
    value: string;
    noBorder?: boolean;
}

const OrderDetail = (props: OrderDetailProps) => {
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
};

function OrderDetailHeaderButton(props: {
    onPress: () => void;
    icon: React.ReactNode;
    label: string;
    height?: number;
}) {
    return (
        <AnimatedButton
            className="rounded-xl px-4 flex-row items-center"
            innerStyle={{
                backgroundColor: "rgba(255,255,255,0.1)",
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.15)",
                ...(props.height ? { height: props.height } : {}),
            }}
            onPress={props.onPress}>
            <View className="mr-2">{props.icon}</View>
            <Text className="text-xl font-bold text-white">{props.label}</Text>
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
                <Text className="text-xl font-bold text-white">
                    {formatPrice(subtotal)}
                </Text>
            </View>

            {discount > 0 && (
                <View className="flex-row justify-between">
                    <Text className="text-xl font-bold text-white opacity-75">
                        Discount
                    </Text>
                    <Text className="text-xl font-bold text-red-400">
                        -{formatPrice(discount)}
                    </Text>
                </View>
            )}

            {serviceFee > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-xl font-bold text-white">Service Fee</Text>
                    <Text className="text-xl font-bold text-white">
                        {formatPrice(serviceFee)}
                    </Text>
                </View>
            )}

            <View className="flex-row justify-between opacity-75">
                <Text className="text-xl font-bold text-white">Tax</Text>
                <Text className="text-xl font-bold text-white">{formatPrice(tax)}</Text>
            </View>

            {tips > 0 && (
                <View className="flex-row justify-between opacity-75">
                    <Text className="text-xl font-bold text-white">Tip</Text>
                    <Text className="text-xl font-bold text-white">
                        {formatPrice(tips)}
                    </Text>
                </View>
            )}

            <View className="flex-row justify-between mt-2 pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                <Text className="text-2xl font-bold text-white">Total</Text>
                <Text className="text-2xl font-bold text-white">
                    {formatPrice(total)}
                </Text>
            </View>

            {amountPaid > 0 && (
                <View className="flex-row justify-between opacity-75 mt-2">
                    <Text className="text-xl font-bold text-white">Amount Paid</Text>
                    <Text className="text-xl font-bold text-white">
                        {formatPrice(amountPaid)}
                    </Text>
                </View>
            )}

            {amountPaid > 0 && remaining > 0 && (
                <View className="flex-row justify-between mt-2 pt-4 border-t-2 border-[rgba(255,255,255,0.1)]">
                    <Text className="text-2xl font-bold text-white">Remaining</Text>
                    <Text className="text-2xl font-bold text-white">
                        {formatPrice(remaining)}
                    </Text>
                </View>
            )}
        </View>
    );
}

interface OrderInfoModalProps {
    order: Order;
    open: boolean;
    setOpen: (open: boolean) => void;
}

export default function OrderInfoModal(props: OrderInfoModalProps) {
    const router = useRouter();

    const isActiveOrder = props.order.order_status !== 2;

    const [headerRowHeight, setHeaderRowHeight] = useState(0);
    const contentHeight =
        headerRowHeight > 0 ? Math.round(headerRowHeight * 0.7) : undefined;

    const handleModifyOrder = () => {
        CartStore.getState().startEdit(props.order);
        props.setOpen(false);
        router.push("/menu" as Href);
    };

    const icons = {
        person: <User width={24} height={24} strokeWidth={2.5} color="white" />,
        phone: <Phone width={24} height={24} strokeWidth={2.5} color="white" />,
        device: (
            <SmartphoneDevice
                width={24}
                height={24}
                strokeWidth={3}
                color="white"
            />
        ),
        cultery: <Cutlery width={24} height={24} strokeWidth={2} color="white" />,
        clock: <Clock width={24} height={24} strokeWidth={2.5} color="white" />,
        edit: <EditPencil width={24} height={24} strokeWidth={2.5} color="white" />,
        printer: <Printer width={24} height={24} strokeWidth={2.5} color="white" />,
    };

    return (
        <Modal
            visible={props.open}
            transparent={true}
            animationType="none"
            onRequestClose={() => props.setOpen(false)}>
            <GestureHandlerRootView style={{ flex: 1 }}>
                <Pressable
                    className="flex-1 justify-center items-center"
                    style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
                    onPress={() => props.setOpen(false)}>
                    <Pressable
                        className="bg-darkerBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] overflow-hidden flex flex-col"
                        style={{
                            elevation: 10,
                            width: "80%",
                            height: "80%",
                        }}
                        onPress={(e) => e.stopPropagation()}>
                        <View
                            className="bg-lighterBg px-8 flex flex-row items-center gap-4"
                            style={{ flex: 1 }}
                            onLayout={(e) =>
                                setHeaderRowHeight(e.nativeEvent.layout.height)
                            }>
                            <View
                                style={{
                                    flex: 1,
                                    height: contentHeight,
                                    justifyContent: "center",
                                }}>
                                <Text className="text-3xl font-bold text-white">
                                    Order #{props.order.order_id}
                                </Text>
                            </View>

                            <OrderDetailHeaderButton
                                onPress={() => addJobToQueue({
                                    payload: {
                                        data: {
                                            type: "order",
                                            body: props.order,
                                        },
                                    },
                                    source: "manual",
                                    requestedStyle: "customer",
                                })}
                                icon={icons.printer}
                                label="Customer Receipt"
                                height={contentHeight}
                            />

                            <OrderDetailHeaderButton
                                onPress={() => addJobToQueue({
                                    payload: {
                                        data: {
                                            type: "order",
                                            body: props.order,
                                        },
                                    },
                                    source: "manual",
                                    requestedStyle: "merchant",
                                })}
                                icon={icons.printer}
                                label="Print Bill"
                                height={contentHeight}
                            />

                            <OrderDetailHeaderButton
                                onPress={handleModifyOrder}
                                icon={icons.edit}
                                label="Modify Order"
                                height={contentHeight}
                            />
                        </View>
                        <View
                            className="p-8 flex-row gap-8"
                            style={{
                                flex: 4,
                            }}>
                            {/* Left Column: Order Details */}
                            <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)]">
                                <Text className="text-2xl font-bold text-white mb-4">
                                    Order Info
                                </Text>
                                <OrderDetail
                                    label={isActiveOrder ? "Due Time" : "Ordered Time"}
                                    icon={icons.clock}
                                    value={
                                        (isActiveOrder
                                            ? format(
                                                addMinutes(props.order.time_placed, 20),
                                                "h:mm a",
                                            )
                                            : format(
                                                props.order.time_placed,
                                                "MM/d/yy h:mm a",
                                            )) +
                                        " (" +
                                        (isActiveOrder ? "Active" : "Past") +
                                        ")"
                                    }
                                />

                                <OrderDetail
                                    label="Customer"
                                    icon={icons.person}
                                    value={
                                        props.order.customer?.first_name +
                                        " " +
                                        props.order.customer?.last_name +
                                        (props.order.customer?.phone
                                            ? " - " +
                                            props.order.customer?.phone?.replace(
                                                /(\d{3})(\d{3})(\d{4})/,
                                                "($1) $2-$3",
                                            )
                                            : "")
                                    }
                                />

                                <OrderDetail
                                    label="Order Method"
                                    icon={icons.device}
                                    value={getOrderMethod(props.order.method_id)}
                                />

                                <OrderDetail
                                    label="Dining Destination"
                                    icon={icons.cultery}
                                    value={props.order.type_id === 1 ? "Dine In" : "To Go"}
                                    noBorder={true}
                                />
                            </View>

                            {/* Right Column: Price Breakdown */}
                            <View className="flex-1 bg-lighterBg rounded-xl p-6 border-2 border-[rgba(255,255,255,0.05)]">
                                <Text className="text-2xl font-bold text-white mb-4">
                                    Price Breakdown
                                </Text>
                                <DetailedPriceBreakdown order={props.order} />
                            </View>
                        </View>
                    </Pressable>
                </Pressable>
            </GestureHandlerRootView>
        </Modal>
    );
}
