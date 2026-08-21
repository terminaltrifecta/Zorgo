"use client";

import Image from "next/image";
import Link from "next/link";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import { menuItemNameToSlug, menuItemSlug } from "@zorgo/universal/utils/menuSlugs";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { ITEM_IMAGE_PREFIX } from "../../images";
import { AccordionSection } from "./Accordion";
import { cn, money } from "./ItemForm/classes";

/** Per-slot Tailwind classes for the accordion menu layout. */
export type AccordionMenuItemClasses = Partial<{
    baseContainer: string;
    categoryContainer: string;
    categoryTrigger: string;
    categoryTitle: string;
    categoryIndicator: string;
    itemsContainer: string;
    itemCard: string;
    itemCardFeatured: string;
    itemCardImageBox: string;
    itemCardImage: string;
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
            "flex flex-col gap-4 p-4 scroll-mt-24 bg-background-elevated border-3 border-foreground/[15%] rounded-xl shadow-sm",
        categoryTrigger: "flex flex-row items-center justify-between p-4",
        categoryTitle: "text-2xl font-bold",
        categoryIndicator: "h-8 w-8",
        itemsContainer: "flex-col gap-4",
        // MN-03: the flat gray card is the default; the old full-red panel is a
        // reserved variant (itemCardFeatured), not the every-item norm.
        itemCard:
            "flex items-center gap-4 p-4 bg-background rounded-xl hover:translate-x-1 transition-all duration-300",
        itemCardFeatured: "bg-primary text-primary-foreground",
        // MN-07: a small square thumb on mobile too, not a full-width photo —
        // the aspect ratio is fixed on the box so an item with no photo still
        // reserves the same row height.
        itemCardImageBox:
            "w-16 h-16 shrink-0 aspect-square bg-background-recessed rounded-lg overflow-hidden",
        itemCardImage: "w-full h-full object-cover",
        // flex-1 (not justify-between on itemCard) so the price stays pinned
        // right whether or not the thumb is showing.
        itemCardTextContainer: "flex flex-1 flex-col gap-2 opacity-75",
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
        itemCardFeatured: cn(d.itemCardFeatured, overrides?.itemCardFeatured),
        itemCardImageBox: cn(d.itemCardImageBox, overrides?.itemCardImageBox),
        itemCardImage: cn(d.itemCardImage, overrides?.itemCardImage),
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
    /** MN-07: small square thumb left of the name/description. Off by default so a menu with no item images (nothing in base_item_images yet) doesn't render a grid of empty placeholders. */
    showImages = false,
    /** MN-03: base_item_ids to render with the reserved featured (red panel) variant instead of the default card. */
    featuredBaseItemIds,
}: {
    items: MenuItem[];
    categories: Category[];
    itemClasses?: AccordionMenuItemClasses;
    showImages?: boolean;
    featuredBaseItemIds?: number[];
}) {
    const slots = mergeAccordionMenuItemClasses(itemClasses);
    const featured = new Set(featuredBaseItemIds);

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
                        showImages={showImages}
                        featured={featured}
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
    showImages,
    featured,
}: {
    category: Category;
    itemsInCategory: MenuItem[];
    slots: ReturnType<typeof mergeAccordionMenuItemClasses>;
    showImages: boolean;
    featured: Set<number>;
}) {
    return (
        <AccordionSection
            id={menuItemNameToSlug(category.name)}
            title={<h2 className={slots.categoryTitle}>{category.name}</h2>}
            slots={{
                container: slots.categoryContainer,
                trigger: slots.categoryTrigger,
                indicator: slots.categoryIndicator,
                body: slots.itemsContainer,
            }}
        >
            {itemsInCategory.map((item) => (
                <ItemCard
                    key={item.base_item_id}
                    item={item}
                    slots={slots}
                    showImage={showImages}
                    featured={featured.has(item.base_item_id)}
                />
            ))}
        </AccordionSection>
    );
}

function ItemCard({
    item,
    slots,
    showImage,
    featured,
}: {
    item: MenuItem;
    slots: ReturnType<typeof mergeAccordionMenuItemClasses>;
    showImage: boolean;
    featured: boolean;
}) {
    const variant = item.variants[0];
    const onSale =
        variant?.display_price != null && variant.display_price < variant.price;
    const imageUrl = showImage ? menuImageUrl(item.images?.[0]) : undefined;

    return (
        <Link
            href={`/menu/${menuItemSlug(item.name, item.base_item_id)}`}
            className={cn(slots.itemCard, featured && slots.itemCardFeatured)}
        >
            {showImage && (
                <div className={slots.itemCardImageBox}>
                    {imageUrl && (
                        <Image
                            src={imageUrl}
                            alt={item.name}
                            width={128}
                            height={128}
                            unoptimized={!imageUrl.startsWith(ITEM_IMAGE_PREFIX)}
                            className={slots.itemCardImage}
                        />
                    )}
                </div>
            )}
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
