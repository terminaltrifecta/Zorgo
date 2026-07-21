"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import { menuItemSlug } from "@zorgo/universal/utils/menuSlugs";

function cn(...parts: Array<string | undefined>) {
    return parts.filter(Boolean).join(" ");
}

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

/** Per-slot Tailwind classes for the accordion menu layout. */
export type AccordionMenuItemClasses = Partial<{
    baseContainer: string;
    categoryContainer: string;
    categoryTrigger: string;
    categoryTitle: string;
    categoryIndicator: string;
    itemsContainer: string;
    itemCard: string;
    itemCardTextContainer: string;
    itemCardName: string;
    itemCardDescription: string;
    itemCardPriceContainer: string;
    itemCardPrice: string;
    itemCardOldPrice: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeAccordionMenuItemClasses}.
 */
export const ACCORDION_MENU_DEFAULT_ITEM_CLASSES: Required<AccordionMenuItemClasses> =
    {
        baseContainer: "flex flex-col gap-4",
        categoryContainer:
            "flex flex-col gap-4 p-4 bg-background-elevated border-3 border-foreground/[15%] rounded-xl shadow-sm",
        categoryTrigger: "flex flex-row items-center justify-between p-4",
        categoryTitle: "text-2xl font-bold",
        categoryIndicator: "h-8 w-8",
        itemsContainer: "flex-col gap-4",
        itemCard:
            "flex items-center justify-between gap-4 p-4 bg-background rounded-xl hover:translate-x-1 transition-all duration-300",
        itemCardTextContainer: "flex flex-col gap-2 opacity-75",
        itemCardName: "text-lg font-semibold",
        itemCardDescription: "text-lg opacity-75",
        itemCardPriceContainer: "flex flex-col gap-2 opacity-75",
        itemCardPrice: "text-lg font-semibold",
        itemCardOldPrice: "text-lg opacity-75 line-through",
    };

export function mergeAccordionMenuItemClasses(
    overrides?: AccordionMenuItemClasses,
) {
    const d = ACCORDION_MENU_DEFAULT_ITEM_CLASSES;
    return {
        baseContainer: cn(d.baseContainer, overrides?.baseContainer),
        categoryContainer: cn(
            d.categoryContainer,
            overrides?.categoryContainer,
        ),
        categoryTrigger: cn(d.categoryTrigger, overrides?.categoryTrigger),
        categoryTitle: cn(d.categoryTitle, overrides?.categoryTitle),
        categoryIndicator: cn(
            d.categoryIndicator,
            overrides?.categoryIndicator,
        ),
        itemsContainer: cn(d.itemsContainer, overrides?.itemsContainer),
        itemCard: cn(d.itemCard, overrides?.itemCard),
        itemCardTextContainer: cn(
            d.itemCardTextContainer,
            overrides?.itemCardTextContainer,
        ),
        itemCardName: cn(d.itemCardName, overrides?.itemCardName),
        itemCardDescription: cn(
            d.itemCardDescription,
            overrides?.itemCardDescription,
        ),
        itemCardPriceContainer: cn(
            d.itemCardPriceContainer,
            overrides?.itemCardPriceContainer,
        ),
        itemCardPrice: cn(d.itemCardPrice, overrides?.itemCardPrice),
        itemCardOldPrice: cn(d.itemCardOldPrice, overrides?.itemCardOldPrice),
    };
}

export function AccordionMenu({
    items,
    categories,
    itemClasses,
}: {
    items: MenuItem[];
    categories: Category[];
    itemClasses?: AccordionMenuItemClasses;
}) {
    const slots = mergeAccordionMenuItemClasses(itemClasses);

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
                    <MenuCategory
                        key={category.category_id}
                        category={category}
                        itemsInCategory={itemsInCategory}
                        slots={slots}
                    />
                );
            })}
        </div>
    );
}

function MenuCategory({
    category,
    itemsInCategory,
    slots,
}: {
    category: Category;
    itemsInCategory: MenuItem[];
    slots: ReturnType<typeof mergeAccordionMenuItemClasses>;
}) {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className={slots.categoryContainer}>
            <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className={slots.categoryTrigger}
            >
                <h2 className={slots.categoryTitle}>{category.name}</h2>
                {isExpanded ? (
                    <ChevronUp className={slots.categoryIndicator} />
                ) : (
                    <ChevronDown className={slots.categoryIndicator} />
                )}
            </button>
            <div
                className={cn(
                    isExpanded ? "flex" : "hidden",
                    slots.itemsContainer,
                )}
            >
                {itemsInCategory.map((item) => (
                    <ItemCard
                        key={item.base_item_id}
                        item={item}
                        slots={slots}
                    />
                ))}
            </div>
        </div>
    );
}

function ItemCard({
    item,
    slots,
}: {
    item: MenuItem;
    slots: ReturnType<typeof mergeAccordionMenuItemClasses>;
}) {
    const variant = item.variants[0];
    const onSale =
        variant?.display_price != null && variant.display_price < variant.price;

    return (
        <Link
            href={`/menu/${menuItemSlug(item.name, item.base_item_id)}`}
            className={slots.itemCard}
        >
            <div className={slots.itemCardTextContainer}>
                <p className={slots.itemCardName}>{item.name}</p>
                {item.description && (
                    <p className={slots.itemCardDescription}>
                        {item.description}
                    </p>
                )}
            </div>
            {variant && (
                <div className={slots.itemCardPriceContainer}>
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
                </div>
            )}
        </Link>
    );
}
