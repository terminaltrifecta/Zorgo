"use client";

import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
import { cn } from "./ItemForm/classes";
import { ItemCard, type ItemCardItemClasses } from "./ItemCard";

/** Per-slot Tailwind classes for the grid menu layout. */
export type GridMenuItemClasses = Partial<{
    baseContainer: string;
    categoryContainer: string;
    categoryTitle: string;
    itemCardContainer: string;
    itemCard: string;
    itemCardImage: string;
    itemCardTextContainer: string;
    itemCardName: string;
    itemCardPrice: string;
    itemCardOldPrice: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeGridMenuItemClasses}.
 */
export const GRID_MENU_DEFAULT_ITEM_CLASSES: Required<GridMenuItemClasses> = {
    baseContainer: "flex flex-col gap-16",
    categoryContainer: "flex flex-col gap-8 scroll-mt-24",
    categoryTitle: "text-4xl text-center font-extrabold text-primary",
    itemCardContainer:
        "flex flex-row flex-wrap gap-8 content-center justify-center py-4 max-w-7xl mx-auto",
    itemCard: "w-60",
    // The grid menu has always shown square tiles; ItemCard defaults to 4:5.
    itemCardImage: "aspect-square",
    itemCardTextContainer: "",
    itemCardName: "",
    itemCardPrice: "",
    itemCardOldPrice: "",
};

export function mergeGridMenuItemClasses(overrides?: GridMenuItemClasses) {
    const d = GRID_MENU_DEFAULT_ITEM_CLASSES;
    return {
        baseContainer: cn(d.baseContainer, overrides?.baseContainer),
        categoryContainer: cn(
            d.categoryContainer,
            overrides?.categoryContainer,
        ),
        categoryTitle: cn(d.categoryTitle, overrides?.categoryTitle),
        itemCardContainer: cn(
            d.itemCardContainer,
            overrides?.itemCardContainer,
        ),
        itemCard: cn(d.itemCard, overrides?.itemCard),
        itemCardImage: cn(d.itemCardImage, overrides?.itemCardImage),
        itemCardTextContainer: cn(
            d.itemCardTextContainer,
            overrides?.itemCardTextContainer,
        ),
        itemCardName: cn(d.itemCardName, overrides?.itemCardName),
        itemCardPrice: cn(d.itemCardPrice, overrides?.itemCardPrice),
        itemCardOldPrice: cn(d.itemCardOldPrice, overrides?.itemCardOldPrice),
    };
}

/** Grid-menu slots that map onto an ItemCard's own slots. */
function cardClasses(
    slots: ReturnType<typeof mergeGridMenuItemClasses>,
): ItemCardItemClasses {
    return {
        card: slots.itemCard,
        imageBox: slots.itemCardImage,
        textContainer: slots.itemCardTextContainer,
        name: slots.itemCardName,
        price: slots.itemCardPrice,
        oldPrice: slots.itemCardOldPrice,
    };
}

export function GridMenu({
    items,
    categories,
    itemClasses,
}: {
    items: MenuItem[];
    categories: Category[];
    itemClasses?: GridMenuItemClasses;
}) {
    const slots = mergeGridMenuItemClasses(itemClasses);
    const card = cardClasses(slots);

    return (
        <div className={slots.baseContainer}>
            {categories.map((category) => {
                const itemsInCategory = items.filter(
                    (item) => item.category_id === category.category_id,
                );
                if (itemsInCategory.length === 0) {
                    return null;
                }
                return (
                    <div
                        key={category.category_id}
                        id={menuItemNameToSlug(category.name)}
                        className={slots.categoryContainer}
                    >
                        <h1 className={slots.categoryTitle}>{category.name}</h1>

                        <div className={slots.itemCardContainer}>
                            {itemsInCategory.map((item) => (
                                <ItemCard
                                    key={item.base_item_id}
                                    item={item}
                                    itemClasses={card}
                                />
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
