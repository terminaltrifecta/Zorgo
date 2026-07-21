import type { Metadata } from "next";
import { baseItemIdFromSlug, menuItemSlug } from "@zorgo/next/slugs";
import { buildMenuItemJsonLd } from "@zorgo/next/seo";
import { menu } from "../../../lib/generated/menu";
import ItemCustomizationClient from "./ItemCustomizationClient";

// Single source of truth for resolving the item a slug points at — shared by
// generateMetadata and the page so the lookup never drifts. Returns undefined
// for an unknown slug; callers degrade gracefully (the page 404s downstream).
function itemFromSlug(slug: string) {
    const baseItemId = baseItemIdFromSlug(slug);
    return menu.items.find((item) => item.base_item_id === baseItemId);
}

// menu items are known at build time from the prebuilt menu — pre-render
// every item page instead of rendering on-demand.
export function generateStaticParams() {
    return menu.items.map((item) => ({
        slug: menuItemSlug(item.name, item.base_item_id),
    }));
}

// only slugs present in the prebuilt menu are valid routes; anything else 404s
// instead of falling through to an on-demand render.
export const dynamicParams = false;

// per-item title/description/OG so each item ranks on its own long-tail terms
// and shares with real context, instead of inheriting the generic root title.
// title is just the item name; the root layout's title template wraps it as
// `<name> | Brand`. metadataBase (set in the root layout) resolves OG URLs, so
// nothing absolute is hardcoded here.
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const item = itemFromSlug(slug);
    if (!item) return {};

    const description =
        item.description ?? `Order ${item.name} online for pickup or delivery.`;

    return {
        title: item.name,
        description,
        openGraph: {
            title: item.name,
            description,
            // Next's typed OpenGraph union has no "product"; "website" is the
            // closest valid value for a standalone item page.
            type: "website",
        },
    };
}

export default async function ItemPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const item = itemFromSlug(slug);

    return (
        <div className="p-8 md:p-16 max-w-4xl mx-auto">
            {item && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(buildMenuItemJsonLd(item)),
                    }}
                />
            )}
            <ItemCustomizationClient baseItemId={baseItemIdFromSlug(slug)} />
        </div>
    );
}
