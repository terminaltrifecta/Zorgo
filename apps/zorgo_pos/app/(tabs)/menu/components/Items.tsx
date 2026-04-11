import "../../../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    TextInput,
    Pressable,
    FlatList,
    ActivityIndicator,
    StyleSheet,
} from "react-native";

import MenuItem from "../../../components/MenuItem";

import { useState, useEffect, useCallback, useMemo } from "react";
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
import {
    openEditItemModal,
    openVariantSelectionModal,
    openPhoneInputModal,
} from "../../../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";

const styles = StyleSheet.create({
    /** Avoid NativeWind `gap` + flex quirks on Android landscape. */
    menuRow: {
        flexDirection: "row",
        width: "100%",
        alignItems: "stretch",
        marginBottom: 16,
        gap: 16,
    },
    /**
     * Flex division happens here only; tiles fill the cell so borders/elevation
     * do not change how wide each column gets (fixes sub-pixel width drift).
     */
    menuCell: {
        flex: 1,
        flexBasis: 0,
        minWidth: 0,
        overflow: "hidden",
    },
});

interface ItemsListProps {
    searchText: string;
    onViewableItemsChanged: (info: any) => void;
    currentCategory: number;
}

export default function ItemsList({
    searchText,
    onViewableItemsChanged,
    currentCategory,
}: ItemsListProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);

    const menu = useMemo(() => {
        return categories.map((category: Category) => ({
            ...category,
            items: items.filter(
                (item) => item.category_id === category.category_id,
            ),
        }));
    }, [items, categories]);

    return (
        <View className="flex-1 bg-primaryBg">
            <FlatList
                className="flex-1 overflow-x-visible px-8 pt-8"
                data={menu}
                renderItem={({ item: menuCategory, index }) => {
                    const rows = [];
                    let curRow = [];
                    for (let i of menuCategory.items) {
                        if (
                            !i.name
                                .toLowerCase()
                                .includes(searchText.toLowerCase())
                        )
                            continue;
                        curRow.push(
                            <MenuItem
                                key={i.base_item_id}
                                menuItem={i}
                                onPress={() =>
                                    openVariantSelectionModal(i.base_item_id)
                                }
                            />,
                        );
                        if (curRow.length === 3) {
                            rows.push(curRow);
                            curRow = [];
                        }
                    }
                    if (curRow.length > 0) {
                        while (curRow.length < 3) {
                            const placeholderKey = `${menuCategory.category_id ?? index}-placeholder-${curRow.length}`;
                            curRow.push(
                                <MenuItem
                                    key={placeholderKey}
                                    menuItem={undefined}
                                    onPress={() => {}}
                                    placeholder={true}
                                />,
                            );
                        }
                        rows.push(curRow);
                    }
                    if (
                        rows.length === 0 ||
                        (currentCategory !== 0 && currentCategory - 1 !== index)
                    )
                        return <></>;

                    return (
                        <View key={index} className="mb-12">
                            <Text className="text-2xl mb-4 ml-2 text-white">
                                {menuCategory.name}
                            </Text>

                            {rows.map((row, rowIndex) => (
                                <View key={rowIndex} style={styles.menuRow}>
                                    <View style={styles.menuCell}>{row[0]}</View>
                                    <View style={styles.menuCell}>{row[1]}</View>
                                    <View style={styles.menuCell}>{row[2]}</View>
                                </View>
                            ))}
                        </View>
                    );
                }}
            />
        </View>
    );
}
