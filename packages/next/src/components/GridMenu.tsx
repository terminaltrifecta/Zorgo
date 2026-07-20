"use client";

import Link from "next/link";
import { useMenu } from "@zorgo/universal/hooks/hooks";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import { menuItemSlug } from "@zorgo/universal/utils/menuSlugs";

function cn(...parts: Array<string | undefined>) {
    return parts.filter(Boolean).join(" ");
}

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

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
    categoryContainer: "flex flex-col gap-8",
    categoryTitle: "text-4xl text-center font-extrabold text-primary",
    itemCardContainer:
        "flex flex-row flex-wrap gap-8 content-center justify-center py-4 max-w-7xl mx-auto",
    itemCard:
        "flex flex-col gap-4 no-underline w-60 hover:translate-y-[-2px] hover:opacity-75 transition-all duration-300",
    itemCardImage:
        "w-full aspect-square bg-background-recessed rounded-2xl overflow-hidden",
    itemCardTextContainer: "flex flex-col opacity-75 px-4 w-full",
    itemCardName: "text-xl font-semibold",
    itemCardPrice: "text-lg",
    itemCardOldPrice: "text-lg line-through opacity-60",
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

export function GridMenu({
    items,
    categories,
    itemClasses,
}: {
    items: MenuItem[];
    categories: Category[];
    itemClasses?: GridMenuItemClasses;
}) {
    const { getItemImageUrl } = useMenu();
    const slots = mergeGridMenuItemClasses(itemClasses);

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
                        className={slots.categoryContainer}
                    >
                        <h1 className={slots.categoryTitle}>{category.name}</h1>

                        <div className={slots.itemCardContainer}>
                            {itemsInCategory.map((item) => (
                                <ItemCard
                                    key={item.base_item_id}
                                    item={item}
                                    imageUrl={getItemImageUrl(item.image_path)}
                                    slots={slots}
                                />
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function ItemCard({
    item,
    imageUrl,
    slots,
}: {
    item: MenuItem;
    imageUrl?: string | null;
    slots: ReturnType<typeof mergeGridMenuItemClasses>;
}) {
    // display_price is baked onto the variant by the SDK when a promo is live
    const variant = item.variants[0];
    const onSale =
        variant?.display_price != null && variant.display_price < variant.price;

    return (
        <Link
            href={`/menu/${menuItemSlug(item.name, item.base_item_id)}`}
            className={slots.itemCard}
        >
            <div className={slots.itemCardImage}>
                {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                    />
                )}
            </div>

            <div className={slots.itemCardTextContainer}>
                <p className={slots.itemCardName}>{item.name}</p>
                {variant && (
                    <>
                        {onSale ? (
                            <>
                                <p className={slots.itemCardPrice}>
                                    {money(variant.display_price!)}
                                </p>
                                <p className={slots.itemCardOldPrice}>
                                    {money(variant.price)}
                                </p>
                            </>
                        ) : (
                            <p className={slots.itemCardPrice}>
                                {money(variant.price)}
                            </p>
                        )}
                    </>
                )}
            </div>
        </Link>
    );
}
