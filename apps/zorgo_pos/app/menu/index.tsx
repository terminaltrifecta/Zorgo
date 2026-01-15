import "../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    TextInput,
    Pressable,
    FlatList,
} from "react-native";

import MenuItem from "../components/MenuItem";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { calculateOrderTotal, MenuStore } from "@zorgo/universal";
import { CartStore, Category } from "@zorgo/universal";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

import { openEditItemModal, openVariantSelectionModal } from "../components/ModalMounter";
import { twMerge } from "tailwind-merge";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {

    // data n stuff
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const cart = CartStore((state) => state.workingOrder);
    const subtotal = calculateOrderTotal(cart)
    // const total = subtotal * 1.06; // unused

    const menu = useMemo(() => {
        return categories.map((category: Category) => {
            return {
                ...category,
                items: items.filter((item) => item.category_id === category.category_id),
            };
        });
    }, [items, categories]);

    // ui states
    const [currentCategory, setCurrentCategory] = useState(0);

    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].item.category_id ?? 0);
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
    }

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

    return (
        <SafeAreaProvider className="flex-1 bg-white flex-row mt-2.5">
            <View className="flex-[3] pb-[30px]">

                {/* Search bar */}
                <View className="px-2.5 border-2 rounded-[18px] mb-2.5 mx-[30px] mt-[30px] border-[rgba(75,75,100,0.15)]">
                    <TextInput
                        className="text-[rgb(75,75,100)] text-xl p-2.5"
                        onChangeText={setSearchText}
                        value={searchText}
                        placeholder="Search items..."
                        placeholderTextColor="rgba(75,75,100,0.5)"
                    />
                </View>

                {/* Categories */}
                <View className="px-[30px] mb-2.5">
                    <FlatList
                        ref={categoryScrollRef}
                        className="overflow-hidden rounded-[10px]"
                        data={categories}
                        horizontal={true}
                        showsHorizontalScrollIndicator={false}
                        renderItem={({ item: category, index }) =>
                            <Pressable
                                key={index}
                                onPress={() => scrollToIndex(index)}
                                className={twMerge(
                                    "p-2.5 px-5 mr-2.5 rounded-[18px]",
                                    index == currentCategory ? "bg-primary" : "bg-[#EBEBEB]"
                                )}
                            >
                                <Text
                                    className={twMerge(
                                        "text-xl font-semibold",
                                        index == currentCategory ? "text-primaryText" : "text-[rgb(75,75,100)]"
                                    )}
                                >{category.name}</Text>
                            </Pressable>
                        }
                    />
                </View>

                {/* Items */}
                <FlatList
                    ref={flatListRef}
                    className="flex-1 px-[30px]"
                    data={menu}
                    viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
                    onViewableItemsChanged={onViewableItemsChanged}
                    onScrollToIndexFailed={(info) => {
                        setTimeout(() => {
                            flatListRef.current?.scrollToIndex({
                                index: info.index,
                                animated: true,
                            });
                        }, 50);
                    }}
                    renderItem={({ item: menuItem, index }) => {
                        // break items into rows of 3 while filtering by search
                        const menuItems = [];
                        let curRow = [];
                        for (let i = 0; i < (menuItem.items).length; i++) {
                            const itemNameLower = (menuItem.items as any)[i].name.toLowerCase();
                            if (itemNameLower.includes(searchText.toLowerCase())) {
                                curRow.push((menuItem.items as any)[i]);
                            }

                            if (curRow.length === 3 || i === (menuItem.items as any).length - 1) {
                                if (curRow.length > 0) menuItems.push(curRow);
                                curRow = [];
                            }
                        }

                        return (
                            <View key={index}>
                                <Text className="text-[32px] font-bold mt-[30px] mb-[10px] text-[rgb(75,75,100)]">{menuItem.name}</Text>
                                {menuItems.map((row, rIndex) =>
                                    <View key={rIndex} className="flex-row justify-center ml-[-10px]">
                                        <MenuItem itemVariant={row[0]} onPress={() => openVariantSelectionModal((row[0] as any).base_item_id)} />
                                        {row.length > 1 ? <MenuItem itemVariant={row[1]} onPress={() => openVariantSelectionModal((row[1] as any).base_item_id)} /> : <View className="flex-1 m-[10px]" />}
                                        {row.length > 2 ? <MenuItem itemVariant={row[2]} onPress={() => openVariantSelectionModal((row[2] as any).base_item_id)} /> : <View className="flex-1 m-[10px]" />}
                                    </View>
                                )}
                            </View>)
                    }}
                />
            </View>

            {/* Cart */}
            <View className="flex-1 p-[30px] border-l-2 border-l-[rgba(75,75,100,0.15)]">
                <FlatList
                    data={cart.items}
                    renderItem={({ item, index }) =>
                        <AnimatedButton onPress={() => {
                            const base = (items as any[]).find((m) =>
                                (m?.variants ?? []).some((v: any) => v?.item_id === item.item_id)
                            );
                            const variant = (base?.variants ?? []).find((v: any) => v?.item_id === item.item_id);

                            if (base?.base_item_id && variant) {
                                openEditItemModal(variant, base.base_item_id, item, index);
                                return;
                            }
                            console.warn("[POS] Could not resolve variant/baseItemId for cart item", { item_id: item.item_id });
                        }}>
                            <View key={index} className="flex-row justify-between items-center py-5 border-b-2 border-b-[rgba(75,75,100,0.15)]">
                                <View>
                                    <View className="flex-row items-center mb-2.5">
                                        <Text className="text-xl text-[rgb(75,75,100)] font-semibold mr-5">{item.name}</Text>
                                        <Text className="text-base text-[rgba(75,75,100,0.5)] font-semibold">${(item.quantity * item.price / 100).toFixed(2)}</Text>
                                    </View>
                                    <Text className="text-base text-[rgba(75,75,100,0.5)] w-[200px]">{item.selections?.map((selection) => selection.group_name).join(", ")}</Text>
                                </View>

                                <View className="items-center ml-5">
                                    <Text className="text-xl text-[rgb(75,75,100)] font-semibold">{item.quantity}</Text>
                                </View>
                            </View>
                        </AnimatedButton>}
                />

                <View>
                    <TouchableOpacity className="bg-[#EBEBEB] p-2.5 rounded-[18px] mb-2.5">
                        <Text className="text-xl text-[rgba(75,75,100,0.5)] font-semibold text-center">No active promotions</Text>
                    </TouchableOpacity>

                    <Link href={"/payment" as Href} asChild>
                        <TouchableOpacity className="bg-primary flex-row justify-center p-5 rounded-[18px] shadow-md">
                            <Text className="text-xl text-primaryText font-semibold">Pay</Text>
                            <Text className="text-xl text-primaryText font-semibold ml-2.5">${(subtotal / 100).toFixed(2)}</Text>
                        </TouchableOpacity>
                    </Link>
                </View>
            </View>
        </SafeAreaProvider>
    );
}