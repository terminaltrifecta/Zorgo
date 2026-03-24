import { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    TouchableOpacity,
    Modal,
} from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

import { addToPrintQueue } from "@zorgo/native/store/PrinterStore";
import {
    BrandingStore,
    calculateOrderTotal,
    getOrderMethod,
    isOrderFullyPaidFromCharges,
    Order,
    OrderItem,
} from "@zorgo";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { useRouter, Href } from "expo-router";
import { twMerge } from "tailwind-merge";
import { format, addMinutes } from "date-fns";
import {
    CreditCard,
    Check,
    MoreHoriz,
    Printer,
    MoreVert,
    User,
    Phone,
    SmartphoneDevice,
    Cutlery,
    Clock,
} from "iconoir-react-native";

const POS_METHOD_ID = 3;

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
                "flex-row items-center justify-between border-b-2 border-faintWhite py-4",
                props.noBorder && "border-b-0",
            )}
        >
            <View className="flex-row items-center gap-2">
                {props.icon}
                <Text className="text-white text-xl">{props.label}</Text>
            </View>

            <Text className="text-white text-xl opacity-50">{props.value}</Text>
        </View>
    );
};

interface OrderInfoModalProps {
    order: Order;
    open: boolean;
    setOpen: (open: boolean) => void;
}

export default function OrderInfoModal(props: OrderInfoModalProps) {
    const router = useRouter();
    const setOrderStatus = useOrderStore((state) => state.setOrderStatus);

    // Be defensive: persisted/partial orders may not have these arrays yet.
    const items = props.order?.items ?? [];
    const isPosOrder = props.order.method_id === POS_METHOD_ID;
    const charges = props.order?.charges ?? [];

    // Display the order's subtotal (not amount paid so far).
    // Using charges here can show $0.00 for unpaid orders that haven't created any charges yet.
    const orderSubtotalCents =
        typeof props.order.subtotal === "number"
            ? props.order.subtotal
            : calculateOrderTotal({ ...props.order, items } as Order);

    // has the order been fully paid for
    const isFullyPaid = isOrderFullyPaidFromCharges(props.order);

    // 1 = preparing, 2 = ready, 3 = served, 4 = removed
    const isActiveOrder =
        props.order.order_status === 1 || props.order.order_status === 2;

    // tranistions between statuses
    const statusNames = {
        1: "Preparing",
        2: "Ready",
        3: "Served",
        4: "Removed",
    };

    const handlePayOrder = () => {
        router.push(`/payment?orderId=${props.order.order_id}` as Href);
    };

    // UI stuff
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
        cultery: (
            <Cutlery width={24} height={24} strokeWidth={2} color="white" />
        ),
        clock: <Clock width={24} height={24} strokeWidth={2.5} color="white" />,
    };

    const page = (
        <>
            {/* Order details */}
            <View className="bg-primaryBg rounded-xl px-6">
                <OrderDetail
                    label="Ordered Time"
                    icon={icons.clock}
                    value={format(props.order.time_placed, "MM/d/yy h:mm a")}
                />
                <OrderDetail
                    label="Customer"
                    icon={icons.person}
                    value={
                        props.order.customer?.first_name +
                        " " +
                        props.order.customer?.last_name +
                        " - " +
                        props.order.customer?.phone?.replace(
                            /(\d{3})(\d{3})(\d{4})/,
                            "($1) $2-$3",
                        )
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
                />
                {/* buttons for overriding status */}
                <View className="flex-row gap-2 mt-8">
                    {([1, 2, 3] as const).map((status) =>
                        status !== props.order.order_status &&
                        status !== props.order.order_status + 1 ? (
                            <Pressable
                                key={status}
                                onPress={() =>
                                    setOrderStatus(props.order.order_id, status)
                                }
                            >
                                <Text className="text-white text-xl opacity-50 p-2">
                                    Mark as{" "}
                                    {
                                        statusNames[
                                            status as keyof typeof statusNames
                                        ]
                                    }
                                </Text>
                            </Pressable>
                        ) : null,
                    )}
                    {props.order.order_status !== 4 && (
                        <Pressable
                            onPress={() =>
                                setOrderStatus(props.order.order_id, 4)
                            }
                        >
                            <Text className="text-red-500 text-xl p-2">
                                Remove Order
                            </Text>
                        </Pressable>
                    )}
                </View>
            </View>
        </>
    );

    return (
        <Modal
            visible={props.open}
            transparent={true}
            animationType="none"
            onRequestClose={() => props.setOpen(false)}
        >
            <TouchableOpacity
                className="flex-1 bg-[rgba(0,0,0,0.3)] justify-center items-center"
                activeOpacity={1}
                onPress={() => props.setOpen(false)}
            >
                <View
                    className="bg-primaryBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] w-1/2 overflow-hidden"
                    style={{ elevation: 4 }}
                >
                    {/* header */}
                    <View className="bg-lighterBg p-6 pl-8 flex-row justify-between items-center">
                        {/* order number */}
                        <Text className="text-2xl font-bold text-white">
                            Order #{props.order.order_id}
                        </Text>
                        {/* buttons */}
                        <View className="flex-row gap-2 justify-end">
                            <TouchableOpacity
                                className="bg-lighterBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                                onPress={() =>
                                    addToPrintQueue(props.order, true)
                                }
                                style={{ elevation: 4 }}
                            >
                                <Printer
                                    width={24}
                                    height={24}
                                    strokeWidth={2}
                                    color="white"
                                />
                                <Text className="text-white text-xl font-semibold">
                                    Print
                                </Text>
                            </TouchableOpacity>

                            {isPosOrder && !isFullyPaid && (
                                <TouchableOpacity
                                    className="bg-lighterBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                                    onPress={handlePayOrder}
                                    style={{ elevation: 4 }}
                                >
                                    <CreditCard
                                        width={24}
                                        height={24}
                                        strokeWidth={2}
                                        color="white"
                                    />
                                    <Text className="text-white text-xl font-semibold">
                                        Pay
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {props.order.order_status !== 3 && (
                                <TouchableOpacity
                                    className="bg-primaryBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                                    style={{ elevation: 4 }}
                                    onPress={() =>
                                        setOrderStatus(
                                            props.order.order_id,
                                            props.order.order_status + 1,
                                        )
                                    }
                                >
                                    <Check
                                        width={24}
                                        height={24}
                                        strokeWidth={2}
                                        color="white"
                                    />
                                    <Text className="text-white text-xl font-semibold">
                                        Mark as{" "}
                                        {
                                            statusNames[
                                                (props.order.order_status +
                                                    1) as keyof typeof statusNames
                                            ]
                                        }
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                    <View className="p-4 gap-4">{page}</View>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}
