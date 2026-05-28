"use client";
import React from "react";
import { useMenu, type MenuItem } from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
import { notFound } from "next/navigation";
import { ItemCustomizationView } from "@zorgo-website-core";

const MENU_FALLBACK_IMAGE = "/images/menu.png";

function resolveImagePlaceholder(imagePath: string | null | undefined): string {
    if (!imagePath) return MENU_FALLBACK_IMAGE;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) return imagePath;
    if (imagePath.startsWith("/")) return imagePath;
    return `https://dhnpoxorllfdobwftkyb.supabase.co/storage/v1/object/public/${imagePath}`;
}

function formatPricePlaceholder(priceCents: number | null | undefined): string {
    if (typeof priceCents !== "number") return "";
    return `$${(priceCents / 100).toFixed(2)}`;
}

export default function MenuItemPage({
    params,
}: {
    params: Promise<{ slug: string }>
}) {
    const { slug } = React.use(params);
    const { items } = useMenu();
    const parsedItemId = Number(slug);
    const item = items.find((entry: MenuItem) =>
        Number.isNaN(parsedItemId)
            ? menuItemNameToSlug(entry.name) === slug
            : entry.base_item_id === parsedItemId || menuItemNameToSlug(entry.name) === slug,
    );

    if (items.length === 0) {
        return <main className="min-h-screen bg-white" />;
    }

    if (!item) notFound();

    const firstVariant = item.variants?.[0];
    const price = formatPricePlaceholder(firstVariant?.display_price ?? firstVariant?.price);

    return (
        <ItemCustomizationView item={item} />
    );
}
