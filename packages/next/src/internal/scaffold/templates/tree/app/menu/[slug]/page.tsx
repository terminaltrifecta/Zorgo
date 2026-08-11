import type { Metadata } from "next";
import {
    ItemCustomizationView,
    menuItemMetadata,
    menuItemStaticParams,
} from "@zorgo/next/item-page";
import { menu } from "../../../lib/generated/menu";

// The page body, its metadata, and its static params all live in
// @zorgo/next/item-page so a package bump updates every site at once. Keep this
// file a thin wrapper — the only thing it owns is the prebuilt menu import.

// menu items are known at build time from the prebuilt menu — pre-render
// every item page instead of rendering on-demand.
export function generateStaticParams() {
    return menuItemStaticParams(menu);
}

// only slugs present in the prebuilt menu are valid routes; anything else 404s
// instead of falling through to an on-demand render.
export const dynamicParams = false;

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return menuItemMetadata(menu, slug);
}

export default async function ItemPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    return <ItemCustomizationView menu={menu} slug={slug} />;
}
