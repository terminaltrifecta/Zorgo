"use client";
import Link from "next/link";
import { useMenu, type MenuItem } from "@zorgo/next";

export default function MenuPage() {
    const { items, categories } = useMenu();

    return (
        <>
            {categories.map((category) => (
                <div key={category.category_id} className="flex flex-col gap-4">
                    <h1 className="text-2xl text-center font-bold">{category.name}</h1>

                    <div className="flex flex-row flex-wrap gap-4 content-center justify-center py-4">

                        {items.filter(item => item.category_id === category.category_id).map(item => {
                            return (
                                <ItemCard
                                    key={item.base_item_id}
                                    item={item}
                                />
                            )
                        })}
                    </div>



                </div>
            ))}
        </>
    );
}

function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

// each card links to /menu/[base_item_id] — see app/menu/[id]/page.tsx
function ItemCard({ item, imageUrl }: { item: MenuItem; imageUrl?: string | null }) {
    // display_price is baked onto the variant by the SDK when a promo is live
    const variant = item.variants[0];
    const onSale =
        variant?.display_price != null && variant.display_price < variant.price;

    return (
        <Link
            href={`/menu/${item.base_item_id}`}
            className="bg-red-500 w-60 h-100 flex flex-col no-underline"
        >
            <div className="flex-3 bg-blue-500">
                {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt={item.name} className="w-full h-full object-cover" />
                )}
            </div>

            <div className="flex flex-1 flex-col bg-green-500 text-center items-center justify-center">
                <h1>{item.name}</h1>
                {variant && (
                    <div className="flex flex-row gap-2">
                        {onSale ? (
                            <>
                                <span className="font-bold">{money(variant.display_price!)}</span>
                                <span className="line-through opacity-60">{money(variant.price)}</span>
                            </>
                        ) : (
                            <span>{money(variant.price)}</span>
                        )}
                    </div>
                )}
                <span className="bg-blue-500 text-white p-2 rounded-md">
                    Customize
                </span>
            </div>
        </Link>
    )
}
