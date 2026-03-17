import "../../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    TextInput,
    Pressable,
    FlatList,
    ActivityIndicator,
} from "react-native";
import { PrinterStore } from "@zorgo/native/store";

import MenuItem from "../../components/MenuItem";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link, router } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import {
    BrandingStore,
    calculateOrderTotal,
    MenuStore,
    RuleSelection,
} from "@zorgo/universal";
import { CartStore, Category, OrderItem } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";

import {
    openEditItemModal,
    openVariantSelectionModal,
    openPhoneInputModal,
} from "../../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { User, DataTransferBoth } from "iconoir-react-native";

const CartItem = ({
    item,
    onPress,
}: {
    item: OrderItem;
    onPress: () => void;
}) => {
    const selections: Record<string, RuleSelection[]> = {};
    for (const selection of item.selections ?? []) {
        if (selections[selection.group_name ?? ""]) {
            selections[selection.group_name ?? ""].push(selection);
        } else {
            selections[selection.group_name ?? ""] = [selection];
        }
    }

    return (
        <Pressable className="flex-row gap-2 pt-8" onPress={onPress}>
            <Text className="text-xl text-white font-semibold">
                {item.quantity} x
            </Text>
            <View className="flex-1 gap-2">
                {/* top row */}
                <View className="flex-row items-center justify-between">
                    <Text className="text-xl text-white font-semibold">
                        {item.name}
                    </Text>
                    <Text className="text-lg text-white font-semibold opacity-75">
                        ${((item.quantity * item.price) / 100).toFixed(2)}
                    </Text>
                </View>
                {/* rules */}
                {Object.entries(selections).map(([groupName, selections]) => (
                    <View key={groupName}>
                        <Text className="text-white opacity-75 text-lg">
                            <Text className="opacity-50">
                                {groupName}
                                {": "}
                            </Text>
                            <Text className="opacity-75">
                                {selections
                                    .flatMap(
                                        (ruleSelection) =>
                                            ruleSelection.selections ?? [],
                                    )
                                    .map((s) =>
                                        s.quantity > 1
                                            ? `${s.quantity}x ${s.name}`
                                            : s.name,
                                    )
                                    .join(", ")}
                            </Text>
                        </Text>
                    </View>
                ))}
                {/* comments */}
                {item.comments && (
                    <Text className="text-white opacity-50 italic text-lg">
                        {item.comments}
                    </Text>
                )}
            </View>
        </Pressable>
    );
};

export default function Cart({
    isCreatingOrder,
    handleAddOrder,
    handleAddOrderAndPay,
}: {
    isCreatingOrder: boolean;
    handleAddOrder: () => void;
    handleAddOrderAndPay: () => void;
}) {
    const cart = CartStore((state) => state.workingOrder);
    const customer = CartStore((state) => state.workingOrder.customer);
    const orderTypeId = CartStore((state) => state.workingOrder.type_id);
    const items = MenuStore((state) => state.items);
    const subtotal = calculateOrderTotal(cart);
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);
    const orderTypeLabel = orderTypeId === 1 ? "Dine In" : "To Go";
    return (
        <View className="flex-1 pt-10">
            <FlatList
                className="flex-1"
                data={cart.items}
                renderItem={({ item, index }) => (
                    <>
                        <CartItem
                            item={item}
                            onPress={() => {
                                const base = (items as any[]).find((m) =>
                                    (m?.variants ?? []).some(
                                        (v: any) => v?.item_id === item.item_id,
                                    ),
                                );
                                const variant = (base?.variants ?? []).find(
                                    (v: any) => v?.item_id === item.item_id,
                                );

                                if (base?.base_item_id && variant) {
                                    openEditItemModal(
                                        variant,
                                        base.base_item_id,
                                        item,
                                        index,
                                    );
                                    return;
                                }
                                console.warn(
                                    "[POS] Could not resolve variant/baseItemId for cart item",
                                    { item_id: item.item_id },
                                );
                            }}
                        />
                        {/*
                        <AnimatedButton
                            onPress={() => {
                                const base = (items as any[]).find((m) =>
                                    (m?.variants ?? []).some(
                                        (v: any) => v?.item_id === item.item_id,
                                    ),
                                );
                                const variant = (base?.variants ?? []).find(
                                    (v: any) => v?.item_id === item.item_id,
                                );

                                if (base?.base_item_id && variant) {
                                    openEditItemModal(
                                        variant,
                                        base.base_item_id,
                                        item,
                                        index,
                                    );
                                    return;
                                }
                                console.warn(
                                    "[POS] Could not resolve variant/baseItemId for cart item",
                                    { item_id: item.item_id },
                                );
                            }}
                        >
                            <View
                                key={index}
                                className="flex-row gap-8 flex items-center"
                            >
                                <View className="flex items-center">
                                    <View className="flex-row items-center gap-4">
                                        <Text className="text-xl text-backgroundText font-semibold">
                                            {item.name}
                                        </Text>
                                        <Text className="text-backgroundText font-semibold">
                                            $
                                            {(
                                                (item.quantity * item.price) /
                                                100
                                            ).toFixed(2)}
                                        </Text>
                                    </View>
                                    {item.selections &&
                                        item.selections.length > 0 && (
                                            <Text className="text-backgroundText w-[200px]">
                                                {item.selections
                                                    .map(
                                                        (selection) =>
                                                            selection.group_name,
                                                    )
                                                    .join(", ")}
                                            </Text>
                                        )}
                                </View>
                                <Text className="text-xl text-backgroundText font-semibold">
                                    {item.quantity}
                                </Text>
                            </View>
                        </AnimatedButton>*/}
                    </>
                )}
            />

            <View className="gap-2">
                {/* Customer button and dining destination */}
                <View className="flex-row gap-2">
                    <Pressable
                        className="p-2 flex-row flex-1 items-center gap-2 justify-center border-2 border-faintWhite rounded-xl"
                        onPress={() =>
                            openPhoneInputModal((c) =>
                                CartStore.getState().setCustomer(c),
                            )
                        }
                    >
                        <User
                            width={24}
                            height={24}
                            color="rgba(255,255,255,0.75)"
                            strokeWidth={2}
                        />
                        <Text className="text-xl  text-white opacity-75">
                            {hasCustomer ? customer.first_name : "Enter phone"}
                        </Text>
                    </Pressable>
                    <Pressable
                        className="p-2 flex-row flex-1 items-center gap-2 bg-red-500 justify-center border-2 border-faintWhite rounded-xl"
                        onPress={() => {
                            PrinterStore.getState().openRegister()
                        }}
                    >

                        <Text className="text-xl  text-white opacity-75">
                            Print
                        </Text>
                    </Pressable>


                    <Pressable
                        className="p-2 flex-row flex-1 items-center gap-2 justify-center border-2 border-faintWhite rounded-xl"
                        onPress={() => {
                            const nextTypeId = orderTypeId === 1 ? 2 : 1;
                            CartStore.getState().setOrderType(nextTypeId);
                        }}
                    >
                        <DataTransferBoth
                            width={24}
                            height={24}
                            color="rgba(255,255,255,0.75)"
                            transform="rotate(90)"
                            strokeWidth={2}
                        />
                        <Text className="text-xl  text-white opacity-75">
                            {orderTypeLabel}
                        </Text>
                    </Pressable>
                </View>

                {/* Add Order & Pay button - creates order and navigates to payment */}
                <TouchableOpacity
                    className={twMerge(
                        " bg-primary flex-row border-2 border-faintWhite justify-center items-center p-5 rounded-xl",
                        cart.items.length === 0 && "opacity-50",
                    )}
                    onPress={handleAddOrderAndPay}
                    disabled={cart.items.length === 0 || isCreatingOrder}
                    style={{ elevation: 5 }}
                >
                    <Text className="text-xl text-primaryText font-semibold">
                        Continue
                    </Text>
                    <Text className="text-xl text-primaryText font-semibold ml-2.5">
                        ${(subtotal / 100).toFixed(2)}
                    </Text>
                </TouchableOpacity>

                {/* Add Order button - creates order and goes back to orders
                <TouchableOpacity
                    className={twMerge(
                        "bg-primary flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
                        cart.items.length === 0 && "opacity-50",
                    )}
                    onPress={handleAddOrder}
                    disabled={cart.items.length === 0 || isCreatingOrder}
                >
                    {isCreatingOrder ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <>
                            <Text className="text-xl text-primaryText font-semibold">
                                Add Order
                            </Text>
                            <Text className="text-xl text-primaryText font-semibold ml-2.5">
                                ${(subtotal / 100).toFixed(2)}
                            </Text>
                        </>
                    )}
                </TouchableOpacity>*/}
            </View>
        </View>
    );
}
