import "../../../global.css"
import {
    Text,
    TouchableOpacity,
    View,
    TextInput,
    Pressable,
    FlatList,
    ActivityIndicator,
} from "react-native";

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
} from "@zorgo/universal";
import { CartStore, Category } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

import {
    openEditItemModal,
    openVariantSelectionModal,
    openPhoneInputModal,
} from "../../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";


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
    const items = MenuStore((state) => state.items);
    const subtotal = calculateOrderTotal(cart);
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);
    return (
        <View style={{ flex: 1 }}>

            <FlatList
                data={cart.items}
                renderItem={({ item, index }) => (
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
                        }}>
                        <View
                            key={index}
                            className="flex-row gap-8 flex items-center">
                            <View className="flex items-center">
                                <View className="flex-row items-center gap-4">
                                    <Text className="text-xl text-backgroundText font-semibold">
                                        {item.name}
                                    </Text>
                                    <Text className="text-backgroundText font-semibold">
                                        ${((item.quantity * item.price) / 100).toFixed(2)}
                                    </Text>
                                </View>
                                {item.selections && item.selections.length > 0 && (
                                    <Text className="text-backgroundText w-[200px]">
                                        {item.selections
                                            .map((selection) => selection.group_name)
                                            .join(", ")}
                                    </Text>
                                )}
                            </View>
                            <Text className="text-xl text-backgroundText font-semibold">
                                {item.quantity}
                            </Text>
                        </View>
                    </AnimatedButton>
                )}
            />


            <View className="gap-2">
                {/* Customer button */}
                <TouchableOpacity
                    className="bg-green-500 p-5 rounded-[18px]"
                    onPress={() =>
                        openPhoneInputModal((c) => CartStore.getState().setCustomer(c))
                    }>
                    <Text className="text-xl  text-[rgb(75,75,100)] font-semibold text-center">
                        {hasCustomer ? customer.first_name : "Add Customer"}
                    </Text>
                </TouchableOpacity>

                {/* Add Order & Pay button - creates order and navigates to payment */}
                <TouchableOpacity
                    className={twMerge(
                        " bg-red-500 flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
                        (cart.items.length === 0) && "opacity-50",
                    )}
                    onPress={handleAddOrderAndPay}
                    disabled={cart.items.length === 0 || isCreatingOrder}>
                    <Text className="text-xl text-accentText font-semibold">Pay</Text>
                    <Text className="text-xl text-accentText font-semibold ml-2.5">
                        ${(subtotal / 100).toFixed(2)}
                    </Text>
                </TouchableOpacity>

                {/* Add Order button - creates order and goes back to orders */}
                <TouchableOpacity
                    className={twMerge(
                        "bg-primary flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
                        (cart.items.length === 0) && "opacity-50",
                    )}
                    onPress={handleAddOrder}
                    disabled={cart.items.length === 0 || isCreatingOrder}>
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
                </TouchableOpacity>
            </View>
        </View>)

}