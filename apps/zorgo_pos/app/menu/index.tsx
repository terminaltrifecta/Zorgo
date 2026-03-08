// pos cart

import { SafeAreaView } from "react-native-safe-area-context";
import "../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    TextInput,
    Pressable,
    FlatList,
    ActivityIndicator,
} from "react-native";

import MenuItem from "../components/MenuItem";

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
} from "../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";

import SearchBar from "./components/Search"
import Cart from "./components/Cart";
import Items from "./components/Items"

export default function Index() {
    // data n stuff
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const cart = CartStore((state) => state.workingOrder);
    const customer = CartStore((state) => state.workingOrder.customer);
    const createPosOrder = useOrderStore((state) => state.createPosOrder);
    const closeModal = useModalStore((state) => state.close);
    const subtotal = calculateOrderTotal(cart);

    // Check if customer has been set (has name or customer_id)
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);

    const [isCreatingOrder, setIsCreatingOrder] = useState(false);

    // Proceed to add order (extracted for reuse)
    const proceedToAddOrder = async () => {
        setIsCreatingOrder(true);
        try {
            await createPosOrder();
            CartStore.getState().resetOrder();
            router.push("/");
        } catch (error) {
            console.error("Failed to create order:", error);
        } finally {
            setIsCreatingOrder(false);
        }
    };

    // Create order and go back to orders list
    const handleAddOrder = async () => {
        if (cart.items.length === 0) return;

        const currentCustomer = CartStore.getState().workingOrder.customer;
        if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
            // Force phone modal - on close, proceed to add order anyway
            openPhoneInputModal(
                (c) => {
                    CartStore.getState().setCustomer(c);
                    closeModal();
                    proceedToAddOrder();
                },
                () => {
                    // onClose callback - proceed to add order even if modal is dismissed
                    proceedToAddOrder();
                },
            );
            return;
        }

        proceedToAddOrder();
    };

    // Proceed to payment (extracted for reuse)
    const proceedToPayment = async () => {
        setIsCreatingOrder(true);
        try {
            const orderId = await createPosOrder();
            router.push(`/payment?orderId=${orderId}` as Href);
        } catch (error) {
            console.error("Failed to create order:", error);
        } finally {
            setIsCreatingOrder(false);
        }
    };

    // Create order and immediately go to payment
    const handleAddOrderAndPay = async () => {
        console.log("handling order and getting ready to pay")
        if (cart.items.length === 0) return;

        const currentCustomer = CartStore.getState().workingOrder.customer;
        if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
            // Force phone modal - on close, proceed to payment anyway
            openPhoneInputModal(
                (c) => {
                    console.log("setting customer", c)
                    CartStore.getState().setCustomer(c);
                    closeModal();
                    proceedToPayment();
                },
                () => {
                    // onClose callback - proceed to payment even if modal is dismissed
                    proceedToPayment();
                },
            );
            return;
        }

        proceedToPayment();
    };


    // ui states
    const [currentCategory, setCurrentCategory] = useState(0);

    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].index ?? 0);
        }
    }, []);

    const flatListRef = useRef<FlatList>(null);
    const scrollToIndex = (index: number) => {
        flatListRef.current?.scrollToIndex({
            animated: true,
            index: index,
            viewOffset: 0,
            viewPosition: 0,
        });
    };

    const categoryScrollRef = useRef<FlatList>(null);

    useEffect(() => {
        setTimeout(function () {
            categoryScrollRef.current?.scrollToIndex({
                animated: true,
                index: currentCategory,
                viewPosition: 0, // Position at the left edge
            });
        }, 100);
    }, [currentCategory]);

    const [searchText, setSearchText] = useState("");

    const backgroundText = BrandingStore(
        (state) => state.branding.background_text,
    );
    return (
        <View className=" h-screen w-screen flex-1 flex-col">

            {/* One at start, one in middle, one at end */}
            <View className="bg-green-500 flex-row justify-between items-center" style={{ flex: 1 }}>
                <View className="w-[20%] bg-pink-500 h-full" >
                    <Text className="text-center">
                        zorgo status icons
                    </Text>
                </View>
                <View className="w-[20%] bg-yellow-500 h-full">
                    <Text className="text-center">
                        The time
                    </Text>
                </View>
                <View className="w-[20%] bg-blue-500 h-full" >
                    <Text className="text-center">
                        wifi, bluetooth, device icons
                    </Text>
                </View>
            </View>

            <View className=" flex-row" style={{ flex: 16 }}>


                <View className="bg-white flex flex-col" style={{ flex: 3 }}>
                    <View className="p-2" style={{ flex: 1 }}> {/*search bar container */}
                        <SearchBar
                            searchText={searchText}
                            setSearchText={setSearchText}
                            backgroundText={backgroundText}
                        />

                    </View>

                    <View className="p-6" style={{ flex: 10 }}>
                        <Items
                            searchText={searchText}
                            flatListRef={flatListRef}
                            onViewableItemsChanged={onViewableItemsChanged}
                        />

                    </View>



                </View>

                <View className="p-3" style={{ flex: 1 }}>
                    <Cart
                        isCreatingOrder={isCreatingOrder}
                        handleAddOrder={handleAddOrder}
                        handleAddOrderAndPay={handleAddOrderAndPay}
                    />

                </View>





            </View>

        </View>
    )
}