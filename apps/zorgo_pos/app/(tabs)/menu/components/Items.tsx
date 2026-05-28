import "../../../../global.css";
import {
    Text,
    View,
    ScrollView,
    StyleSheet,
    Pressable,
} from "react-native";

import MenuItem from "../../../components/MenuItem";

import { memo, useDeferredValue, useMemo } from "react";
import { MenuStore } from "@zorgo/universal";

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
    onClearSearch?: () => void;
}

type MenuRow =
    | { key: string; type: "header"; title: string }
    | {
          key: string;
          type: "items";
          itemIds: [number | null, number | null, number | null];
      };

const MenuCategoryHeader = memo(function MenuCategoryHeader({
    title,
}: {
    title: string;
}) {
    return <Text className="text-2xl mb-4 ml-2 text-white">{title}</Text>;
});

type StoreMenuItem = ReturnType<typeof MenuStore.getState>["items"][number];
type ItemLookup = Map<number, StoreMenuItem>;
type SearchableMenuItem = {
    item: StoreMenuItem;
    normalizedName: string;
};

const MenuListRow = memo(function MenuListRow({
    item,
    itemLookup,
}: {
    item: MenuRow;
    itemLookup: ItemLookup;
}) {
    if (item.type === "header") {
        return <MenuCategoryHeader title={item.title} />;
    }

    return (
        <View style={styles.menuRow}>
            {item.itemIds.map((itemId, index) => {
                const menuItem = itemId != null ? itemLookup.get(itemId) : undefined;
                return (
                    <View
                        key={`${item.key}-${itemId ?? `placeholder-${index}`}`}
                        style={styles.menuCell}
                    >
                        <MenuItem
                            menuItem={menuItem}
                            placeholder={!menuItem}
                        />
                    </View>
                );
            })}
        </View>
    );
});

export default function ItemsList({
    searchText,
    currentCategory,
    onClearSearch,
}: ItemsListProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const deferredSearchText = useDeferredValue(searchText.trim().toLowerCase());

    const itemLookup = useMemo(
        () => new Map(items.map((item) => [item.base_item_id, item])),
        [items],
    );

    const itemsByCategory = useMemo(() => {
        const groupedItems = new Map<number, SearchableMenuItem[]>();
        for (const item of items) {
            const bucket = groupedItems.get(item.category_id) ?? [];
            bucket.push({
                item,
                normalizedName: item.name.toLowerCase(),
            });
            groupedItems.set(item.category_id, bucket);
        }

        return groupedItems;
    }, [items]);

    const rows = useMemo(() => {
        const nextRows: MenuRow[] = [];

        for (const [index, category] of categories.entries()) {
            if (currentCategory !== 0 && currentCategory - 1 !== index) {
                continue;
            }

            const matchingItems = (itemsByCategory.get(category.category_id) ?? [])
                .filter(({ normalizedName }) =>
                    normalizedName.includes(deferredSearchText),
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
                        rowItems[0]?.item.base_item_id ?? null,
                        rowItems[1]?.item.base_item_id ?? null,
                        rowItems[2]?.item.base_item_id ?? null,
                    ],
                });
            }
        }

        return nextRows;
    }, [categories, currentCategory, deferredSearchText, itemsByCategory]);

    if (rows.length === 0 && deferredSearchText) {
        return (
            <View className="flex-1 bg-primaryBg items-center justify-center gap-4">
                <Text className="text-white/50 text-xl text-center">
                    No items found for "{deferredSearchText}"
                </Text>
                <Pressable onPress={onClearSearch}>
                    <Text className="text-white text-base font-semibold underline">
                        Clear search
                    </Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View className="flex-1 bg-primaryBg">
            <ScrollView
                className="flex-1 overflow-x-visible px-8 pt-8"
                showsVerticalScrollIndicator={false}
            >
                {rows.map((row) => (
                    <MenuListRow
                        key={row.key}
                        item={row}
                        itemLookup={itemLookup}
                    />
                ))}
            </ScrollView>
        </View>
    );
}
