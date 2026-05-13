import { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    Modal,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
    getOrderMethod,
    Order,
    CartStore,
} from "@zorgo";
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
    Trash

} from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { PrinterStore } from "@zorgo/native/store";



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
                backgroundColor: '#44444E',
                borderWidth: 2,
                borderColor: 'rgba(255,255,255,0.15)',
                ...(props.height ? { height: props.height } : {}),
            }}
            onPress={props.onPress}
        >
            <View className="mr-2">
                {props.icon}
            </View>
            <Text className="text-white text-xl font-semibold">
                {props.label}
            </Text>
        </AnimatedButton>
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

    const charges = props.order?.charges ?? [];

    const processor = PrinterStore.getState().processor;

    const [headerRowHeight, setHeaderRowHeight] = useState(0);
    const contentHeight = headerRowHeight > 0 ? Math.round(headerRowHeight * 0.7) : undefined;


    const handlePayOrder = () => {
        router.push(`/payment?orderId=${props.order.order_id}` as Href);
    };

    const handleModifyOrder = () => {
        CartStore.getState().startEditSession(props.order);
        props.setOpen(false);
        router.push("/menu" as Href);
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
        edit: <EditPencil width={24} height={24} strokeWidth={2.5} color="white" />,
        trash: <Trash width={24} height={24} strokeWidth={2.5} color="white" />,
        printer: <Printer width={24} height={24} strokeWidth={2.5} color="white" />,
    };



    return (
        <Modal
            visible={props.open}
            transparent={true}
            animationType="none"
            onRequestClose={() => props.setOpen(false)}
        >
            <GestureHandlerRootView style={{ flex: 1 }}>
                <Pressable
                    className="flex-1 justify-center items-center"
                    style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
                    onPress={() => props.setOpen(false)}
                >
                    <View
                        className="bg-primaryBg rounded-2xl border-2 border-faintWhite overflow-hidden flex flex-col"
                        style={{
                            elevation: 4,
                            width: '80%',
                            height: '80%',
                        }}
                    >
                        <View
                            className="bg-lighterBg px-8 flex flex-row items-center gap-4"
                            style={{ flex: 1 }}
                            onLayout={(e) => setHeaderRowHeight(e.nativeEvent.layout.height)}
                        >
                            <View
                                style={{
                                    flex: 1,
                                    height: contentHeight,
                                    justifyContent: 'center',
                                }}
                            >
                                <Text className="text-[30px] font-bold text-white">
                                    Order #{props.order.order_id}
                                </Text>
                            </View>

                            <OrderDetailHeaderButton
                                onPress={() => processor.enqueue(
                                    {
                                        payload:
                                        {
                                            data: {
                                                type: "order",
                                                body: props.order
                                            },
                                        },
                                        source: "manual",
                                        requestedStyle: "customer"
                                    })}
                                icon={icons.printer}
                                label="Customer Receipt"
                                height={contentHeight}
                            />

                            <OrderDetailHeaderButton
                                onPress={() => processor.enqueue(
                                    {
                                        payload:
                                        {
                                            data: {
                                                type: "order",
                                                body: props.order
                                            },
                                        },
                                        source: "manual",
                                        requestedStyle: "merchant"
                                    })}
                                icon={icons.printer}
                                label="Kitchen Receipt"
                                height={contentHeight}
                            />

                            <OrderDetailHeaderButton
                                onPress={handleModifyOrder}
                                icon={icons.edit}
                                label="Modify Order"
                                height={contentHeight}
                            />

                            {/*


         <OrderDetailHeaderButton
                                onPress={() => console.log("modify order function would be here")}
                                icon={icons.trash}
                                label="Void Order"
                                height={contentHeight}
                            />



*/}

                        </View>
                        <View className="p-4 gap-4"
                            style={{
                                flex: 4,
                            }}
                        >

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


                        </View>
                    </View>
                </Pressable>
            </GestureHandlerRootView>
        </Modal>
    );
}
