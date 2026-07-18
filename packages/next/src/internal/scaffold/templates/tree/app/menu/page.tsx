"use client";
import Link from "next/link";
import { useMenu, useHydrateMenu, type MenuItem } from "@zorgo/next";
import { Plus } from "lucide-react";
import { menu } from "../../lib/generated/menu";

export default function MenuPage() {
    useHydrateMenu(menu); // client first paint; boot refreshes it
    const store = useMenu();
    // zustand v4 serves getInitialState() (empty) on the server, so the store is
    // never populated during SSR. Fall back to the prebuilt import so crawlers get
    // real HTML; the client swaps to the filtered store data once boot runs.
    const items = store.items.length ? store.items : menu.items;
    const categories = store.categories.length
        ? store.categories
        : menu.categories;

    return (
        <div className="flex flex-col gap-16 py-16">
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
                        className="flex flex-col gap-8"
                    >
                        <h1 className="text-4xl text-center font-extrabold text-primary">
                            {category.name}
                        </h1>

                        <div className="flex flex-row flex-wrap gap-8 content-center justify-center py-4 max-w-7xl mx-auto">
                            {itemsInCategory.map((item) => {
                                return (
                                    <ItemCard
                                        key={item.base_item_id}
                                        item={item}
                                    />
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

// each card links to /menu/[base_item_id] — see app/menu/[id]/page.tsx
function ItemCard({
    item,
    imageUrl,
}: {
    item: MenuItem;
    imageUrl?: string | null;
}) {
    // display_price is baked onto the variant by the SDK when a promo is live
    const variant = item.variants[0];
    const onSale =
        variant?.display_price != null && variant.display_price < variant.price;

    return (
        <Link
            href={`/menu/${item.base_item_id}`}
            className="flex flex-col gap-4 no-underline w-60"
        >
            <div className="w-full aspect-square bg-background-recessed rounded-2xl overflow-hidden">
                {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                    />
                )}
            </div>

            <div className="flex flex-col opacity-75 px-4 w-full">
                <p className="text-xl font-semibold">{item.name}</p>
                {variant && (
                    <>
                        {onSale ? (
                            <>
                                <p className="font-semibold text-lg">
                                    {money(variant.display_price!)}
                                </p>
                                <p className="line-through opacity-60 text-md">
                                    {money(variant.price)}
                                </p>
                            </>
                        ) : (
                            <p className="text-lg">{money(variant.price)}</p>
                        )}
                    </>
                )}
            </div>
        </Link>
    );
}
