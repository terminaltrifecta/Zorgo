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
    const branding = BrandingStore((state) => state.branding);

    const isActiveOrder = props.order.order_status !== 2;
    const isPastOrder = props.order.order_status === 2;

    const completeOrder = useOrderStore((state) => state.completeOrder);

    // Be defensive: persisted/partial orders may not have these arrays yet.
    const items = props.order?.items ?? [];

    // Determine if this is an unpaid POS order
    const isPosOrder = props.order.method_id === POS_METHOD_ID;
    const isUnpaid = props.order.order_status === 1;

    const charges = props.order?.charges ?? [];

    const total = charges.reduce((sum, c) => sum + (c.total || 0), 0);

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
                    noBorder={true}
                />
            </View>

            {/* Buttons */}
            <View className="flex-row gap-4 justify-end">
                <TouchableOpacity
                    className="bg-primaryBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                    onPress={() => addToPrintQueue(props.order, true)}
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

                {isPosOrder && isUnpaid && (
                    <TouchableOpacity
                        className="bg-primaryBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                        onPress={handlePayOrder}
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

                {isActiveOrder && (
                    <TouchableOpacity
                        className="bg-lighterBg rounded-xl p-4 py-2 border-2 border-faintWhite flex-row items-center gap-2"
                        onPress={() => completeOrder(props.order.order_id)}
                    >
                        <Check
                            width={24}
                            height={24}
                            strokeWidth={2}
                            color="white"
                        />
                        <Text className="text-white text-xl font-semibold">
                            Complete
                        </Text>
                    </TouchableOpacity>
                )}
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
                    className="bg-primaryBg rounded-2xl border-2 border-faintBlack w-1/2 overflow-hidden"
                    style={{ elevation: 4 }}
                >
                    <View className="bg-lighterBg p-6 px-8">
                        <Text className="text-2xl font-bold text-white">
                            Order #{props.order.order_id}
                        </Text>
                        {/* buttons */}
                        <View className="flex-row gap-2 justify-end">
                            <TouchableOpacity
                                className="bg-lighterBg rounded-xl p-4 py-2 border-2 border-faintBlack flex-row items-center gap-2"
                                onPress={() =>
                                    addToPrintQueue(props.order, true)
                                }
                                style={{ elevation: 2 }}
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

                            {isPosOrder && !isUnpaid && (
                                <TouchableOpacity
                                    className="bg-lighterBg rounded-xl p-4 py-2 border-2 border-faintBlack flex-row items-center gap-2"
                                    onPress={handlePayOrder}
                                    style={{ elevation: 2 }}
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
                                    className="bg-primaryBg rounded-xl p-4 py-2 border-2 border-faintBlack flex-row items-center gap-2"
                                    style={{ elevation: 2 }}
                                    onPress={() => { console.log("please fix") }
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
                                            ["Ordered", "Completed"][
                                            props.order.order_status - 1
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
