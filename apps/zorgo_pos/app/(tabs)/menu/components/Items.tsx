import "../../../../global.css";
import { Text, View, StyleSheet, Pressable } from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";

import MenuItem from "../../../components/MenuItem";
import NativeWindScrollView from "@zorgo/native/components/NativeWindScrollView";

import {
    createElement,
    memo,
    useCallback,
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
} from "react";
import { MenuStore } from "@zorgo/universal";

const styles = StyleSheet.create({
    /** Replaces ScrollView `px-8 pt-8` (NativeWind can't style the createElement'd list). */
    listContent: {
        paddingHorizontal: 32,
        paddingTop: 32,
    },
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

/** Imperative scroll target from a category-strip tap. `nonce` forces re-fire on repeat taps. */
export interface CategoryScrollTarget {
    categoryIndex: number;
    nonce: number;
}

interface ItemsListProps {
    searchText: string;
    /** Set by the parent when a category chip is tapped; jumps the list to that header. */
    scrollTarget: CategoryScrollTarget | null;
    /** Reports the top-most visible category as the user scrolls (drives the strip). */
    onVisibleCategoryChange: (categoryIndex: number) => void;
    onClearSearch?: () => void;
}

type MenuRow =
    | { key: string; type: "header"; categoryIndex: number; title: string }
    | {
          key: string;
          type: "items";
          categoryIndex: number;
          /** Always `ITEMS_PER_ROW` long; trailing `null`s render as invisible placeholders. */
          itemIds: (number | null)[];
      };

/** Grid columns. Short rows are padded with `null` so tiles never stretch to fill the row. */
const ITEMS_PER_ROW = 3;

/** Fallback window to re-enable scroll→category sync if momentum never settles after a tap-jump. */
const PROGRAMMATIC_SCROLL_RESET_MS = 600;

const VIEWABILITY_CONFIG = {
    itemVisiblePercentThreshold: 50,
} as const;

/** Stable across renders so FlashList doesn't warn about changing viewability handlers. */
const keyExtractor = (item: MenuRow) => item.key;
const getItemType = (item: MenuRow) => item.type;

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
    scrollTarget,
    onVisibleCategoryChange,
    onClearSearch,
}: ItemsListProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const deferredSearchText = useDeferredValue(searchText.trim().toLowerCase());

    const listRef = useRef<FlashListRef<MenuRow>>(null);
    /** True while a tap-triggered scroll is animating; suppresses scroll→category sync. */
    const isProgrammaticScroll = useRef(false);
    const programmaticTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    const { rows, headerIndexByCategory } = useMemo(() => {
        const nextRows: MenuRow[] = [];
        const headerMap = new Map<number, number>();

        for (const [index, category] of categories.entries()) {
            const matchingItems = (itemsByCategory.get(category.category_id) ?? [])
                .filter(({ normalizedName }) =>
                    normalizedName.includes(deferredSearchText),
                );

            if (matchingItems.length === 0) {
                continue;
            }

            headerMap.set(index, nextRows.length);
            nextRows.push({
                key: `header-${category.category_id}`,
                type: "header",
                categoryIndex: index,
                title: category.name,
            });

            for (
                let rowIndex = 0;
                rowIndex < matchingItems.length;
                rowIndex += ITEMS_PER_ROW
            ) {
                const itemIds = Array.from(
                    { length: ITEMS_PER_ROW },
                    (_, column) =>
                        matchingItems[rowIndex + column]?.item.base_item_id ?? null,
                );
                nextRows.push({
                    key: `category-${category.category_id}-row-${rowIndex / ITEMS_PER_ROW}`,
                    type: "items",
                    categoryIndex: index,
                    itemIds,
                });
            }
        }

        return { rows: nextRows, headerIndexByCategory: headerMap };
    }, [categories, deferredSearchText, itemsByCategory]);

    /** Mirror the latest header map so the scroll effect can read it without re-firing. */
    const headerIndexRef = useRef(headerIndexByCategory);
    headerIndexRef.current = headerIndexByCategory;

    const renderItem = useCallback(
        ({ item }: { item: MenuRow }) => (
            <MenuListRow item={item} itemLookup={itemLookup} />
        ),
        [itemLookup],
    );

    const onViewableItemsChanged = useCallback(
        ({
            viewableItems,
        }: {
            viewableItems: { index: number | null; isViewable: boolean; item: MenuRow }[];
        }) => {
            if (isProgrammaticScroll.current) return;

            let topIndex = Number.POSITIVE_INFINITY;
            let topCategory: number | null = null;
            for (const token of viewableItems) {
                if (!token.isViewable || token.index == null) continue;
                if (token.index < topIndex) {
                    topIndex = token.index;
                    topCategory = token.item?.categoryIndex ?? null;
                }
            }

            if (topCategory != null) {
                onVisibleCategoryChange(topCategory);
            }
        },
        [onVisibleCategoryChange],
    );

    const clearProgrammaticScroll = useCallback(() => {
        if (programmaticTimeout.current) {
            clearTimeout(programmaticTimeout.current);
            programmaticTimeout.current = null;
        }
        isProgrammaticScroll.current = false;
    }, []);

    // Tap on a category chip -> jump the list to that category header.
    useEffect(() => {
        if (!scrollTarget) return;
        const flatIndex = headerIndexRef.current.get(scrollTarget.categoryIndex);
        if (flatIndex == null) return;

        isProgrammaticScroll.current = true;
        if (programmaticTimeout.current) clearTimeout(programmaticTimeout.current);
        listRef.current?.scrollToIndex({
            index: flatIndex,
            animated: true,
            viewPosition: 0,
        });
        // Fallback in case onMomentumScrollEnd doesn't fire (short/instant scrolls).
        programmaticTimeout.current = setTimeout(() => {
            isProgrammaticScroll.current = false;
            programmaticTimeout.current = null;
        }, PROGRAMMATIC_SCROLL_RESET_MS);
        // headerIndexRef is a stable ref; only the new target should trigger a jump.
    }, [scrollTarget]);

    // Clear any pending timeout on unmount.
    useEffect(() => {
        return () => clearProgrammaticScroll();
    }, [clearProgrammaticScroll]);

    if (rows.length === 0 && deferredSearchText) {
        return (
            <View className="flex-1 bg-primaryBg items-center justify-center gap-4">
                <Text className="text-white/50 text-xl text-center">
                    No items found for &quot;{deferredSearchText}&quot;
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
            {createElement(FlashList<MenuRow>, {
                ref: listRef,
                data: rows,
                renderItem,
                keyExtractor,
                getItemType,
                extraData: itemLookup,
                drawDistance: 500,
                onViewableItemsChanged,
                viewabilityConfig: VIEWABILITY_CONFIG,
                onMomentumScrollEnd: clearProgrammaticScroll,
                // A manual drag should immediately resume scroll->category sync.
                onScrollBeginDrag: clearProgrammaticScroll,
                showsVerticalScrollIndicator: false,
                contentContainerStyle: styles.listContent,
                // Non-wrapped inner ScrollView so the FlashList ref's scrollToIndex
                // actually moves the list under NativeWind (component form for v2).
                renderScrollComponent: NativeWindScrollView,
            })}
        </View>
    );
}
