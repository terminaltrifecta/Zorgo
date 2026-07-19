import { baseItemIdFromSlug, menuItemSlug } from "@zorgo/next/slugs";
import { menu } from "../../../lib/generated/menu";
import ItemCustomizationClient from "./ItemCustomizationClient";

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

export default async function ItemPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const baseItemId = baseItemIdFromSlug(slug);

    return (
        <div className="p-8 md:p-16 max-w-4xl mx-auto">
            <ItemCustomizationClient baseItemId={baseItemId} />
        </div>
    );
}
