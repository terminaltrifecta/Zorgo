import { useExternalDisplay } from "react-native-external-display";
import ExternalDisplay from "react-native-external-display";
import { View, useWindowDimensions, Text, Image } from "react-native";
import React from "react";
import { CartStore, LocationStore, BrandingStore, PromotionStore } from "@zorgo/universal/store";
import { usePathname } from "expo-router";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { OrderItem } from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import { useCartTotals } from "@zorgo/universal/store/CartStore";
import { useGetPaymentStatus } from "@zorgo/native/store/StripeStore";
import usePaymentViewStore, { type PaymentStep } from "../../payment/store";

enum State {
    UNITIIALIZED,
    IDLE,
    MENU,
    PAYMENT_START,
    PAYMENT_COMPLETE,
    PAYMENT_FAIL
}

function paymentState(flow: PaymentStep): State {
    if (flow.step !== "outcome") return State.PAYMENT_START;
    return flow.outcome.kind === "declined" ? State.PAYMENT_FAIL : State.PAYMENT_COMPLETE;
}

function useDisplayBranding() {
    const primaryColor = BrandingStore((s) => s.branding?.primary);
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

    const logoUrl = BrandingStore((s) => s.logoUrl);

    const logoSource = logoUrl ? { uri: logoUrl } : null;

    let activePage: State = State.UNITIIALIZED;
    const currentPage = usePathname();
    const flow = usePaymentViewStore((s) => s.flow);
    const balance = usePaymentViewStore((s) => s.balance);

    switch (currentPage) {
        case "/menu":
            activePage = State.MENU;
            break;
        case "/payment":
            activePage = paymentState(flow);
            break;
        default:
            activePage = State.IDLE;
            break;
    }

    return {
        state: activePage,
        flow,
        balance,
        order,
        franchiseId,
        locationName,
        logoSource,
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
                {state === State.PAYMENT_FAIL && <PaymentFailedView />}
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
    const allPromotions = PromotionStore((s) => s.allPromotions);
    const lineTotal = calculateItemPrice(item);
    const discountAmount = item.discount_amount ?? 0;
    const hasDiscount = discountAmount > 0;
    const discountedTotal = lineTotal - discountAmount;

    const promoName = item.applied_promo_id
        ? allPromotions.find((p) => p.id === item.applied_promo_id)?.name
        : undefined;

    const hasSelections = (item.selections?.length ?? 0) > 0;
    const hasComment = !!item.comments?.trim();

    return (
        <View className="py-3 border-b border-neutral-800">
            <View className="flex-row justify-between items-start">
                <View className="flex-1 pr-4">
                    <Text className="text-3xl text-white">
                        <Text className="text-neutral-400">{item.quantity}x </Text>
                        {item.name}
                    </Text>
                </View>
                <View className="items-end">
                    {hasDiscount ? (
                        <>
                            <Text className="text-xl text-neutral-500 line-through">
                                {formatPrice(lineTotal)}
                            </Text>
                            <Text className="text-3xl text-green-400">
                                {formatPrice(discountedTotal)}
                            </Text>
                        </>
                    ) : (
                        <Text className="text-3xl text-white">{formatPrice(lineTotal)}</Text>
                    )}
                </View>
            </View>

            {hasSelections && (
                <View className="mt-1 ml-10 gap-0.5">
                    {item.selections!.flatMap((rule, rIdx) =>
                        rule.selections.map((sel, sIdx) => (
                            <Text
                                key={`${rIdx}-${sIdx}`}
                                className="text-xl text-neutral-400"
                            >
                                {sel.name}
                                {sel.upcharge > 0 ? ` +${formatPrice(sel.upcharge)}` : ""}
                            </Text>
                        ))
                    )}
                </View>
            )}

            {hasComment && (
                <Text className="text-xl text-neutral-500 italic mt-1 ml-10">
                    {item.comments}
                </Text>
            )}

            {hasDiscount && (
                <Text className="text-xl text-green-600 mt-1 ml-10">
                    {promoName ? `${promoName} · ` : ""}
                    -{formatPrice(discountAmount)}
                </Text>
            )}
        </View>
    );
}


// ==================== subviews ====================

const IdleView = React.memo(function IdleView() {
    const { locationName, logoSource } = useCustomerDisplay();

    return (
        <View className="flex-1 flex-col">
            <View className="flex-1 items-center justify-center gap-4">
                <Text className="text-4xl text-neutral-400 text-center">Welcome to</Text>
                <Text className="text-7xl font-bold text-white text-center">
                    {locationName ?? "Our Restaurant"}
                </Text>
            </View>

            <View className="flex-1 items-center justify-center px-8">
                {logoSource && (
                    <View
                        className="items-center justify-center overflow-hidden"
                        style={{ width: "100%", maxWidth: 560, height: "100%", maxHeight: 260 }}
                    >
                        <Image
                            source={{ uri: logoSource.uri }}
                            style={{ width: "100%", height: "100%", resizeMode: "contain" }}
                        />
                    </View>
                )}
            </View>

            <View className="flex-1 items-center justify-end pb-4" />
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
                    <View className="flex-1">
                        {order.items.map((item, index) => (
                            <ItemRow
                                key={String(item.order_item_id ?? `${item.item_id}-${index}`)}
                                item={item}
                            />
                        ))}
                    </View>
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
    const { total, balance, flow } = useCustomerDisplay();
    const paymentStatus = useGetPaymentStatus();
    const amountDue = balance?.remaining ?? total;
    const paid = balance?.paid ?? 0;

    // The customer is the one holding the card, so they get the do-not-remove
    // instruction — a stale status from an earlier attempt must not leak in.
    const isProcessing = flow.step === "collecting" && paymentStatus === "processing";

    return (
        <View className="flex-1 justify-center px-12">
            <View className="w-full rounded-3xl border border-neutral-800 bg-neutral-950 px-12 py-10">
                <Text className="text-2xl text-neutral-400 text-center uppercase">
                    Amount Due
                </Text>
                <Text
                    className="text-8xl font-bold text-center mt-4 text-white"
                >
                    {formatPrice(amountDue)}
                </Text>
                {paid > 0 && (
                    <Text className="text-2xl text-neutral-400 text-center mt-3">
                        {formatPrice(paid)} of {formatPrice(balance!.total)} paid
                    </Text>
                )}
                <View className="mt-8 pt-8 border-t border-neutral-800">
                    <Text className="text-3xl text-white text-center">
                        {isProcessing
                            ? "Processing — do not remove card"
                            : flow.step === "cash_tender"
                                ? "Please pay your cashier"
                                : "Tap, insert, or swipe"}
                    </Text>
                </View>
            </View>
        </View>
    );
});

const ReceiptView = React.memo(function ReceiptView() {
    const { total, order, balance, flow } = useCustomerDisplay();
    const firstName = order.customer?.first_name?.trim();
    const outcome = flow.step === "outcome" ? flow.outcome : null;

    const heading =
        outcome?.kind === "change_due"
            ? "Change Due"
            : outcome?.kind === "balance_due"
                ? "Balance Remaining"
                : "Payment Approved";
    const amount =
        outcome?.kind === "change_due"
            ? outcome.change
            : outcome?.kind === "balance_due"
                ? (balance?.remaining ?? 0)
                : (balance?.paid ?? total);

    return (
        <View className="flex-1 justify-center px-12">
            <View className="w-full rounded-3xl border border-neutral-800 bg-neutral-950 px-12 py-10 items-center">
                {outcome?.kind === "paid" && (
                    <View className="w-28 h-28 rounded-full bg-green-500/20 border border-green-500 items-center justify-center">
                        <Text className="text-6xl font-bold text-green-400">✓</Text>
                    </View>
                )}
                <Text className="text-6xl font-bold text-white text-center mt-6">
                    {heading}
                </Text>
                {outcome?.kind === "paid" && (
                    <Text className="text-3xl text-neutral-300 text-center mt-3">
                        {firstName ? `Thank you, ${firstName}.` : "Thank you for your order."}
                    </Text>
                )}
                <View className="w-full mt-8 pt-8 border-t border-neutral-800">
                    <Text className="text-2xl text-neutral-400 text-center">
                        {outcome?.kind === "paid" ? "Total Paid" : "Amount"}
                    </Text>
                    <Text className="text-6xl font-bold text-white text-center mt-2">
                        {formatPrice(amount)}
                    </Text>
                    <Text className="text-xl text-neutral-500 text-center mt-4">
                        Receipt available from your cashier
                    </Text>
                </View>
            </View>
        </View>
    );
});

const PaymentFailedView = React.memo(function PaymentFailedView() {
    const { total, balance } = useCustomerDisplay();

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
                    {formatPrice(balance?.remaining ?? total)}
                </Text>
            </View>
        </View>
    );
});
