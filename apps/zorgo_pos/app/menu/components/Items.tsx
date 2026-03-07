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


interface ItemsListProps {
    searchText: string;
    flatListRef: React.RefObject<FlatList | null>;
    onViewableItemsChanged: (info: any) => void;
}

export default function ItemsList({ searchText, flatListRef, onViewableItemsChanged }: ItemsListProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);

    const menu = useMemo(() => {
        return categories.map((category: Category) => ({
            ...category,
            items: items.filter((item) => item.category_id === category.category_id),
        }));
    }, [items, categories]);

    return (
        <View className="flex-1">
            <FlatList
                ref={flatListRef}
                className="flex-1"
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
                    for (let i = 0; i < menuItem.items.length; i++) {
                        const itemNameLower = (menuItem.items as any)[
                            i
                        ].name.toLowerCase();
                        if (itemNameLower.includes(searchText.toLowerCase())) {
                            curRow.push((menuItem.items as any)[i]);
                        }

                        if (
                            curRow.length === 3 ||
                            i === (menuItem.items as any).length - 1
                        ) {
                            if (curRow.length > 0) menuItems.push(curRow);
                            curRow = [];
                        }
                    }

                    return (
                        <View key={index}>
                            <Text className="text-4xl font-bold mt-2 mb-6 text-[rgb(75,75,100)]">
                                {menuItem.name}
                            </Text>
                            {menuItems.map((row, rIndex) => (
                                <View
                                    key={rIndex}
                                    className="flex-row justify-center ml-[-10px]">
                                    <MenuItem
                                        itemVariant={row[0]}
                                        onPress={() =>
                                            openVariantSelectionModal(
                                                (row[0] as any).base_item_id,
                                            )
                                        }
                                    />
                                    {row.length > 1 ? (
                                        <MenuItem
                                            itemVariant={row[1]}
                                            onPress={() =>
                                                openVariantSelectionModal(
                                                    (row[1] as any).base_item_id,
                                                )
                                            }
                                        />
                                    ) : (
                                        <View className="flex-1 m-[10px]" />
                                    )}
                                    {row.length > 2 ? (
                                        <MenuItem
                                            itemVariant={row[2]}
                                            onPress={() =>
                                                openVariantSelectionModal(
                                                    (row[2] as any).base_item_id,
                                                )
                                            }
                                        />
                                    ) : (
                                        <View className="flex-1 m-[10px]" />
                                    )}
                                </View>
                            ))}
                        </View>
                    );
                }}
            />
        </View>
    );
}