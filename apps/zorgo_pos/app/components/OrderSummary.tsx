import { View, Text, Pressable, StyleSheet } from "react-native";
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
} from "iconoir-react-native";
import { useState } from "react";

const POS_METHOD_ID = 3;

const OrderSummary = ({ order }: { order: Order }) => {
    const router = useRouter();
    const branding = BrandingStore((state) => state.branding);

    const selectedDate = useOrderStore((state) => state.startDate);

    const isActiveOrder = order.order_status !== 2 && !selectedDate;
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

    return (
        <View
            className={twMerge(
                "bg-primaryBg rounded-2xl m-5 overflow-hidden flex-1 border-2 border-faintWhite",
                isPastOrder && "opacity-75",
            )}
            style={{ elevation: 10 }}
        >
            <OrderInfoModal
                order={order}
                open={orderInfoModalOpen}
                setOpen={setOrderInfoModalOpen}
            />
            <View className="p-5 bg-lighterBg">
                {/* name and buttons */}
                <View className="flex-row justify-between items-center">
                    {/* left side: name and due time */}
                    <View>
                        <Text className="text-2xl font-semibold text-white">
                            {order.customer.first_name +
                                " " +
                                order.customer.last_name}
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
                                <Text className="text-white text-xl opacity-75 font-semibold">
                                    Past Order
                                </Text>
                                <Text className="text-white text-xl opacity-75">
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
                    <View className="flex-row items-center gap-4">
                        <View>
                            <Text className="text-white text-xl opacity-50">
                                {order.type_id === 1 ? "Dine In" : "To Go"}
                            </Text>
                            <Text className="text-white text-xl opacity-50">
                                #{order.order_id}
                            </Text>
                        </View>
                    </View>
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

            <View className="p-5 flex-1">
                {items.map((item: OrderItem, index: number) => (
                    <View className="mb-5 flex-row" key={index}>
                        <Text
                            className={twMerge(
                                "text-xl font-bold mr-2.5 text-white",
                            )}
                        >
                            {item.quantity}
                        </Text>

                        <View className="flex-1">
                            <Text className="text-xl font-semibold text-white mb-2.5">
                                {item.name}
                            </Text>

                            <View className="ml-2.5 flex-1">
                                {/* Render rules selections */}
                                {item.selections?.map((ruleSelection: any) => {
                                    return (
                                        <View key={ruleSelection.rule_id}>
                                            <Text className="text-base font-semibold text-white mt-2 mb-1">
                                                {ruleSelection.group_name}
                                            </Text>
                                            {ruleSelection.selections.map(
                                                (selection: any) => (
                                                    <Text
                                                        key={selection.id}
                                                        className="text-sm text-white opacity-75 mt-0.5"
                                                    >
                                                        • {selection.name}{" "}
                                                        {selection.upcharge > 0
                                                            ? `+$${(selection.upcharge / 100).toFixed(2)}`
                                                            : ""}
                                                    </Text>
                                                ),
                                            )}
                                        </View>
                                    );
                                })}

                                {item.components &&
                                    item.components.length > 0 && (
                                        <View>
                                            <Text className="text-base font-semibold text-white mt-2 mb-1">
                                                Removed Ingredients
                                            </Text>
                                            {item.components.map(
                                                (
                                                    component: any,
                                                    compIndex: number,
                                                ) => {
                                                    if (
                                                        component.quantity_servings ===
                                                        0
                                                    ) {
                                                        return (
                                                            <Text
                                                                key={compIndex}
                                                                className="text-sm text-white opacity-75 mt-0.5"
                                                            >
                                                                •{" "}
                                                                {component.name}
                                                            </Text>
                                                        );
                                                    }
                                                    return null;
                                                },
                                            )}
                                        </View>
                                    )}

                                {item.comments && (
                                    <Text className="text-base font-semibold text-white mt-2 mb-1">
                                        {"Comments from customer: " +
                                            item.comments}
                                    </Text>
                                )}
                            </View>
                        </View>
                    </View>
                ))}
            </View>
            <View className="flex flex-row justify-between">
                <View className="justify-center items-center">
                    {charges.reduce(
                        (sum: number, charge: any) => sum + (charge.tip || 0),
                        0,
                    ) > 0 && (
                        <Text className="text-xl font-semibold text-white mt-2 mb-1 ml-4">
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
                </View>

                {/* bottom of card, total and complete button */}

                <View className="flex-row justify-between flex-1 items-center p-5">
                    <Text className="text-3xl font-bold text-white opacity-50">
                        {"$" + (Number(total) / 100).toFixed(2)}
                    </Text>

                    {isActiveOrder && (
                        <Pressable
                            className="bg-lighterBg p-3 rounded-full border-0 border-faintWhite"
                            style={{ elevation: 5 }}
                            onPress={() => completeOrder(order.order_id)}
                        >
                            <Check
                                width={20}
                                height={20}
                                strokeWidth={2}
                                color="white"
                            />
                        </Pressable>
                    )}
                </View>
            </View>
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
});

export default OrderSummary;
