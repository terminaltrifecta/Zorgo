import "../../../../global.css";
import {
    Text,
    View,
    FlatList,
    StyleSheet,
} from "react-native";

import MenuItem from "../../../components/MenuItem";

import { memo, useDeferredValue, useMemo } from "react";
import { MenuStore } from "@zorgo/universal";
import { openVariantSelectionModal } from "../../../components/ModalMounter";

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
    currentCategory: number;
}

type MenuRow =
    | { key: string; type: "header"; title: string }
    | {
          key: string;
          type: "items";
          itemIds: [number | null, number | null, number | null];
      };

const ITEM_ROW_HEIGHT = 170;
const HEADER_ROW_HEIGHT = 52;

const MenuCategoryHeader = memo(function MenuCategoryHeader({
    title,
}: {
    title: string;
}) {
    return <Text className="text-2xl mb-4 ml-2 text-white">{title}</Text>;
});

export default function ItemsList({
    searchText,
    currentCategory,
}: ItemsListProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const deferredSearchText = useDeferredValue(searchText.trim().toLowerCase());

    const { rows, itemLookup, rowOffsets } = useMemo(() => {
        const nextRows: MenuRow[] = [];
        const lookup = new Map(items.map((item) => [item.base_item_id, item]));
        const itemsByCategory = new Map<number, typeof items>();

        for (const item of items) {
            const bucket = itemsByCategory.get(item.category_id) ?? [];
            bucket.push(item);
            itemsByCategory.set(item.category_id, bucket);
        }

        for (const [index, category] of categories.entries()) {
            if (currentCategory !== 0 && currentCategory - 1 !== index) {
                continue;
            }

            const matchingItems = (itemsByCategory.get(category.category_id) ?? [])
                .filter((item) =>
                    item.name.toLowerCase().includes(deferredSearchText),
                );

            if (matchingItems.length === 0) {
                continue;
            }

            nextRows.push({
                key: `header-${category.category_id}`,
                type: "header",
                title: category.name,
            });

            for (let rowIndex = 0; rowIndex < matchingItems.length; rowIndex += 3) {
                const rowItems = matchingItems.slice(rowIndex, rowIndex + 3);
                nextRows.push({
                    key: `category-${category.category_id}-row-${rowIndex / 3}`,
                    type: "items",
                    itemIds: [
                        rowItems[0]?.base_item_id ?? null,
                        rowItems[1]?.base_item_id ?? null,
                        rowItems[2]?.base_item_id ?? null,
                    ],
                });
            }
        }

        const offsets: number[] = [];
        let currentOffset = 0;
        for (const row of nextRows) {
            offsets.push(currentOffset);
            currentOffset +=
                row.type === "header" ? HEADER_ROW_HEIGHT : ITEM_ROW_HEIGHT;
        }

        return { rows: nextRows, itemLookup: lookup, rowOffsets: offsets };
    }, [categories, currentCategory, deferredSearchText, items]);

    const getItemLayout = useMemo(
        () => (_: ArrayLike<MenuRow> | null | undefined, index: number) => {
            const row = rows[index];
            const length = row?.type === "header" ? HEADER_ROW_HEIGHT : ITEM_ROW_HEIGHT;
            const offset = rowOffsets[index] ?? 0;
            return { index, length, offset };
        },
        [rowOffsets, rows],
    );

    return (
        <View className="flex-1 bg-primaryBg">
            <FlatList
                className="flex-1 overflow-x-visible px-8 pt-8"
                data={rows}
                keyExtractor={(item) => item.key}
                initialNumToRender={12}
                maxToRenderPerBatch={8}
                updateCellsBatchingPeriod={32}
                windowSize={7}
                removeClippedSubviews
                getItemLayout={getItemLayout}
                renderItem={({ item }) => {
                    if (item.type === "header") {
                        return <MenuCategoryHeader title={item.title} />;
                    }

                    return (
                        <View style={styles.menuRow}>
                            {item.itemIds.map((itemId, index) => {
                                const menuItem =
                                    itemId != null ? itemLookup.get(itemId) : undefined;
                                return (
                                    <View
                                        key={`${item.key}-${itemId ?? `placeholder-${index}`}`}
                                        style={styles.menuCell}
                                    >
                                        <MenuItem
                                            menuItem={menuItem}
                                            onPress={() => {
                                                if (menuItem) {
                                                    openVariantSelectionModal(
                                                        menuItem.base_item_id,
                                                    );
                                                }
                                            }}
                                            placeholder={!menuItem}
                                        />
                                    </View>
                                );
                            })}
                        </View>
                    );
                }}
            />
        </View>
    );
}
