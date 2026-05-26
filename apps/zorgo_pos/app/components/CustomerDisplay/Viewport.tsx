import { useExternalDisplay } from "react-native-external-display";
import ExternalDisplay from "react-native-external-display";
import { View, useWindowDimensions, Text, FlatList } from "react-native";
import React from "react";
import { CartStore, LocationStore, BrandingStore } from "@zorgo/universal/store";
import { usePathname } from "expo-router";
import Animated, { useSharedValue, useAnimatedStyle } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { OrderItem } from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import { useCartTotals } from "@zorgo/universal/store/CartStore";

enum State {
    UNITIIALIZED,
    IDLE,
    MENU,
    PAYMENT_START,
    PAYMENT_COLLECTING,
    PAYMENT_COMPLETE,
    PAYMENT_FAIL
}

function useDisplayBranding() {
    const primaryColor = BrandingStore((s) => s.branding?.primary_color);
    return { primaryColor: primaryColor ?? "#FFFFFF" };
}

// mounts the viewport into the external display
export default function CustomerDisplay() {
    const screens = useExternalDisplay();
    const screenKeys = Object.keys(screens);
    const screenId = screenKeys[0];

    return (
        <ExternalDisplay
            screen={screenId}
            fallbackInMainScreen={false}
            pointerEvents="none">
            <Viewport />
        </ExternalDisplay>
    )
}

// hook for accessing data
function useCustomerDisplay() {
    const order = CartStore((s) => s.workingOrder);
    const franchiseId = LocationStore((s) => s.selectedLocation?.franchise_id);
    const locationName = LocationStore((s) => s.selectedLocation?.name);

    const { subtotal, discount, tax, serviceFee, total } = useCartTotals();

    //const logoSource = BrandingStore((s) => s.branding.logo); // add logo
    //const displayCtaText = BrandingStore((s) => s.branding.display_cta_text); // add this

    let activePage: State = State.UNITIIALIZED;
    const currentPage = usePathname();

    switch (currentPage) {
        case "/":
            activePage = State.IDLE;
            break;
        case "/menu":
            activePage = State.MENU;
            break;
        case "/payment":
            activePage = State.PAYMENT_START;
            break;
        case "/payment/success":
            activePage = State.PAYMENT_COMPLETE;
            break;
        case "/payment/failure":
            activePage = State.PAYMENT_FAIL;
            break;
        default:
            activePage = State.UNITIIALIZED;
            break;
    }

    return {
        state: activePage,
        order,
        franchiseId,
        locationName,
        // logoSource,
        // displayCtaText,
        total,
        subtotal,
        tax,
        serviceFee,
        discount
    }
}

// content being shown
export function Viewport() {
    const { state } = useCustomerDisplay();

    return (
        <View pointerEvents="none" className="flex-1">
            <View className="w-full h-full p-8 bg-black">
                {state === State.IDLE && <IdleView />}
                {state === State.MENU && <MenuView />}
                {state === State.PAYMENT_START && <PaymentView />}
                {state === State.PAYMENT_COMPLETE && <ReceiptView />}
                {state === State.PAYMENT_FAIL && <CreateCustomerView />}
                {state === State.UNITIIALIZED && <UninitializedView />}
            </View>
        </View>
    )
}


const DEBUG_WIDTH = 300;

export function DebugViewport() {
    const screens = useExternalDisplay();
    const screenKeys = Object.keys(screens);
    const externalScreen = screens[screenKeys[0]];
    const { width: deviceWidth, height: deviceHeight } = useWindowDimensions();

    const displayWidth = externalScreen?.width ?? deviceWidth;
    const displayHeight = externalScreen?.height ?? deviceHeight;
    const aspectRatio = displayWidth / displayHeight;
    const debugHeight = DEBUG_WIDTH / aspectRatio;

    const offsetX = useSharedValue(16);
    const offsetY = useSharedValue(16);
    const startX = useSharedValue(16);
    const startY = useSharedValue(16);

    const panGesture = Gesture.Pan()
        .onBegin(() => {
            startX.value = offsetX.value;
            startY.value = offsetY.value;
        })
        .onUpdate((e) => {
            offsetX.value = startX.value + e.translationX;
            offsetY.value = startY.value + e.translationY;
        });

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: offsetX.value },
            { translateY: offsetY.value },
        ],
    }));

    const scale = DEBUG_WIDTH / displayWidth;
    const contentStyle = {
        width: displayWidth,
        height: displayHeight,
        transform: [
            { translateX: -(displayWidth / 2) * (1 - scale) },
            { translateY: -(displayHeight / 2) * (1 - scale) },
            { scale },
        ],
    } as const;

    return (
        <GestureDetector gesture={panGesture}>
            <Animated.View
                style={[
                    {
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: DEBUG_WIDTH,
                        height: debugHeight,
                        borderRadius: 8,
                        overflow: "hidden",
                        borderWidth: 2,
                        borderColor: "rgba(255,0,0,0.6)",
                    },
                    animatedStyle,
                ]}
            >
                <View style={contentStyle} pointerEvents="none">
                    <Viewport />
                </View>
            </Animated.View>
        </GestureDetector>
    );
}


// ==================== shared UI ====================

function PriceSummaryRow({
    label,
    amount,
    labelClassName = "text-2xl text-neutral-400",
    amountClassName = "text-2xl text-white",
    amountStyle,
}: {
    label: string;
    amount: number;
    labelClassName?: string;
    amountClassName?: string;
    amountStyle?: { color: string };
}) {
    return (
        <View className="flex-row justify-between items-center">
            <Text className={labelClassName}>{label}</Text>
            <Text className={amountClassName} style={amountStyle}>
                {formatPrice(amount)}
            </Text>
        </View>
    );
}

function ItemRow({ item }: { item: OrderItem }) {
    const lineTotal = calculateItemPrice(item);

    return (
        <View className="flex-row justify-between items-start py-3 border-b border-neutral-800">
            <View className="flex-1 pr-4">
                <Text className="text-3xl text-white">
                    <Text className="text-neutral-400">{item.quantity}x </Text>
                    {item.name}
                </Text>
            </View>
            <Text className="text-3xl text-white">{formatPrice(lineTotal)}</Text>
        </View>
    );
}


// ==================== subviews ====================

function UninitializedView() {
    return <View className="flex-1 bg-black" />;
}

const IdleView = React.memo(function IdleView() {
    const { locationName /* logoSource, displayCtaText */ } = useCustomerDisplay();

    return (
        <View className="flex-1 flex-col">
            <View className="flex-1 items-center justify-center gap-4">
                <Text className="text-4xl text-neutral-400 text-center">Welcome to</Text>
                <Text className="text-7xl font-bold text-white text-center">
                    {locationName ?? "Our Restaurant"}
                </Text>
            </View>

            <View className="flex-1 items-center justify-center">
                {/* {logoSource && (
                    <Image
                        source={logoSource}
                        style={{ width: 360, height: 360, resizeMode: "contain" }}
                    />
                )} */}
            </View>

            <View className="flex-1 items-center justify-end pb-4">
                <Text className="text-xl text-neutral-500 text-center">
                    {/* {displayCtaText} */}
                </Text>
            </View>
        </View>
    );
});

const MenuView = React.memo(function MenuView() {
    const { order, subtotal, tax, serviceFee, discount, total } = useCustomerDisplay();
    const { primaryColor } = useDisplayBranding();
    const hasItems = order.items.length > 0;

    return (
        <View className="flex-1 flex-row gap-8">
            <View className="flex-[2]">
                <Text className="text-5xl font-bold text-white mb-6">Cart</Text>
                {!hasItems ? (
                    <View className="flex-1 justify-center">
                        <Text className="text-3xl text-neutral-500 text-center">
                            Add items to start your order
                        </Text>
                    </View>
                ) : (
                    <FlatList
                        data={order.items}
                        keyExtractor={(item, index) =>
                            String(item.order_item_id ?? `${item.item_id}-${index}`)
                        }
                        renderItem={({ item }) => <ItemRow item={item} />}
                        showsVerticalScrollIndicator={false}
                    />
                )}
            </View>

            <View className="flex-1 justify-end gap-4 border-l border-neutral-800 pl-8">
                <PriceSummaryRow label="Subtotal" amount={subtotal} />
                <PriceSummaryRow label="Tax" amount={tax} />
                {serviceFee > 0 && (
                    <PriceSummaryRow label="Service fee" amount={serviceFee} />
                )}
                {discount > 0 && (
                    <PriceSummaryRow
                        label="Discount"
                        amount={-discount}
                        amountClassName="text-2xl text-green-400"
                    />
                )}
                <View className="border-t border-neutral-700 pt-4 mt-2">
                    <View className="flex-row justify-between items-center">
                        <Text className="text-3xl font-bold text-white">Total</Text>
                        <Text
                            className="text-4xl font-bold"
                            style={{ color: primaryColor }}
                        >
                            {formatPrice(total)}
                        </Text>
                    </View>
                </View>
            </View>
        </View>
    );
});

const PaymentView = React.memo(function PaymentView() {
    const { total } = useCustomerDisplay();
    const { primaryColor } = useDisplayBranding();

    return (
        <View className="flex-1 items-center justify-center gap-8">
            <Text className="text-3xl text-neutral-400 text-center">
                Please present your card
            </Text>
            <Text
                className="text-8xl font-bold text-center"
                style={{ color: primaryColor }}
            >
                {formatPrice(total)}
            </Text>
            <Text className="text-xl text-neutral-500 text-center">
                Tap · Insert · Swipe
            </Text>
        </View>
    );
});

const ReceiptView = React.memo(function ReceiptView() {
    const { total, order } = useCustomerDisplay();
    const { primaryColor } = useDisplayBranding();
    const firstName = order.customer?.first_name?.trim();

    return (
        <View className="flex-1 items-center justify-center gap-6">
            <Text
                className="text-8xl font-bold"
                style={{ color: primaryColor }}
            >
                ✓
            </Text>
            <Text className="text-6xl font-bold text-white text-center">
                Thank you!
            </Text>
            {firstName ? (
                <Text className="text-3xl text-neutral-300 text-center">
                    Thanks, {firstName}!
                </Text>
            ) : null}
            <View className="flex-row items-center gap-4 mt-4">
                <Text className="text-2xl text-neutral-400">Order total</Text>
                <Text className="text-3xl font-semibold text-white">
                    {formatPrice(total)}
                </Text>
            </View>
        </View>
    );
});

const CreateCustomerView = React.memo(function CreateCustomerView() {
    const { total } = useCustomerDisplay();

    return (
        <View className="flex-1 items-center justify-center gap-6 px-12">
            <Text className="text-5xl font-bold text-white text-center">
                Payment Unsuccessful
            </Text>
            <Text className="text-2xl text-neutral-400 text-center leading-10">
                Please try a different payment method or ask your cashier for help.
            </Text>
            <View className="flex-row items-center gap-4 mt-6">
                <Text className="text-2xl text-neutral-400">Total due</Text>
                <Text className="text-3xl font-semibold text-white">
                    {formatPrice(total)}
                </Text>
            </View>
        </View>
    );
});
