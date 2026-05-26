import { useExternalDisplay } from "react-native-external-display";
import ExternalDisplay from "react-native-external-display";
import { View, useWindowDimensions } from "react-native";
import { Text } from "react-native";
import { Image } from "react-native";
import { useRef } from "react";
import React from "react";
import { OrderStore, CartStore, LocationStore, BrandingStore } from "@zorgo/universal/store";
import { usePathname } from "expo-router";
import Animated, { useSharedValue, useAnimatedStyle } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { OrderItem } from "@zorgo/universal/interfaces";

enum State {
    UNITIIALIZED,
    IDLE,
    MENU,
    PAYMENT_START,
    PAYMENT_COLLECTING,
    PAYMENT_COMPLETE,
    PAYMENT_FAIL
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
    // data for the secondary display
    const order = CartStore((s) => s.workingOrder);
    const franchiseId = LocationStore((s) => s.selectedLocation?.franchise_id);
    const locationName = LocationStore((s) => s.selectedLocation?.name);

    //const logoSource = BrandingStore((s) => s.branding.logo); // add logo
    //const displayCtaText = BrandingStore((s) => s.branding.display_cta_text); // add this

    const total = order.total;
    const subtotal = order.subtotal ?? 0;
    const tax = order.tax;
    const serviceFee = order.service_fee;
    const discount = order.discount;

    // what the display should show


    let activePage: State = State.UNITIIALIZED;

    const currentPage = usePathname();

    console.log("currentPage", currentPage);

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
        <View pointerEvents="none" className="">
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

    // Prefer external display dimensions for accurate aspect ratio preview
    const displayWidth = externalScreen?.width ?? deviceWidth;
    const displayHeight = externalScreen?.height ?? deviceHeight;
    const aspectRatio = displayWidth / displayHeight;
    const debugHeight = DEBUG_WIDTH / aspectRatio;

    // Track cumulative offset so each new drag starts from where it stopped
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

    // Scale the full-res content down to fit DEBUG_WIDTH.
    // RN scales from center, so compensate with translations to pin the top-left corner.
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




// ==================== subviews ====================
function UninitializedView() {
    return (
        <View className="flex-1 flex-col gap-8" />
    )
}

const IdleView = React.memo(() => {
    const { locationName, /* logoSource, displayCtaText */ } = useCustomerDisplay();

    return (
        <View className="flex-1 flex-col gap-8">

            <View className="flex-[1] items-center justify-center gap-6 ">
                <Text className="text-8xl font-bold text-white text-center">
                    Welcome to {locationName}!
                </Text>
            </View>



            <View className="flex-[1] items-center justify-center">
                {/* {logoSource && (
                    <Image
                        source={logoSource}
                        style={{ width: 360, height: 360, resizeMode: "contain" }}
                    />
                )} */}
            </View>

            <View className="flex-[1]">
                <Text className="text-xl font-bold text-white text-center mt-auto">
                    {/* {displayCtaText} */}
                </Text>
            </View>
        </View>

    )
})

function MenuView() {
    const { order } = useCustomerDisplay();
    const hasItems = order.items.length > 0;
    // show active cart


    function ItemRow({ item }: { item: OrderItem }) {
        return (
            <View className="flex-row justify-between">
                <Text className="text-4xl font-bold text-white">{item.quantity}x {item.name}</Text>

            </View>
        )
    }


    return (
        <View>
            <Text className="text-8xl font-bold text-white">
                Cart
            </Text>
            {!hasItems && (
                <Text className="text-4xl font-bold text-white">
                    No items in cart
                </Text>
            )}
            {hasItems && order.items.map(item => {
                return <ItemRow key={item.item_id} item={item} />
            })}
            <View className="flex flex-col gap-4 bg-red-500 w-full h-2">

            </View>
        </View>

    )
}

function PaymentView() {
    // show payment form
    return (
        <View className="flex-1 flex-col gap-8">
            <Text>Payment</Text>
        </View>
    )
}

function ReceiptView() {
    // show receipt
    return (
        <View className="flex-1 flex-col gap-8">
            <Text>Receipt View</Text>
        </View>
    )
}

function CreateCustomerView() {
    return (
        <View className="flex-1 flex-col gap-8">
            <Text>Create Customer</Text>
        </View>
    )
}