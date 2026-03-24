// pos cart

import { SafeAreaView } from "react-native-safe-area-context";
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

import BackButton from "../../components/BackButton";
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

import SearchBar from "./components/Search";
import Cart from "./components/Cart";
import Items from "./components/Items";
import { usePosOrderActions } from "../../hooks/usePosOrderActions";

export default function Index() {
    // data n stuff
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const cart = CartStore((state) => state.workingOrder);
    const customer = CartStore((state) => state.workingOrder.customer);
    const subtotal = calculateOrderTotal(cart);

    // Check if customer has been set (has name or customer_id)
    const hasCustomer = !!(customer?.first_name || customer?.customer_id);

    const { isCreatingOrder, handleAddOrder, handleAddOrderAndPay } =
        usePosOrderActions();

    // ui states
    const [currentCategory, setCurrentCategory] = useState(0);

    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].index ?? 0);
        }
    }, []);

    const [searchText, setSearchText] = useState("");

    const backgroundText = BrandingStore(
        (state) => state.branding.background_text,
    );
    return (
        <View className="flex-1 flex-col bg-primaryBg">
            <View className=" flex-row" style={{ flex: 16 }}>
                <View className="flex flex-col" style={{ flex: 3 }}>
                    <View className="px-8 bg-primaryBg border-b-0 border-faintWhite">
                        {/*search bar container */}
                        <SearchBar
                            searchText={searchText}
                            setSearchText={setSearchText}
                            categories={[
                                "All",
                                ...categories.map((category) => category.name),
                            ]}
                            setCurrentCategory={setCurrentCategory}
                            currentCategory={currentCategory}
                        />
                    </View>

                    <View className="" style={{ flex: 1 }}>
                        <Items
                            searchText={searchText}
                            currentCategory={currentCategory}
                            onViewableItemsChanged={onViewableItemsChanged}
                        />
                    </View>
                </View>

                <View className="p-8 bg-darkerBg" style={{ flex: 1 }}>
                    <Cart
                        isCreatingOrder={isCreatingOrder}
                        handleAddOrder={handleAddOrder}
                        handleAddOrderAndPay={handleAddOrderAndPay}
                    />
                </View>
            </View>
        </View>
    );
}
