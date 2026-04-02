import Image from "next/image";
import { useMenu, type Component, type ItemVariant } from "@zorgo-website-core";
import Link from "next/link";
import { menuItemNameToSlug } from "@zorgo";

export default function FeaturedCard({ item_id, imagePath }: { item_id: number, imagePath: string }) {
    const menu = useMenu();
    const item = menu.items.find(i => i.variants.some(v => v.item_id === item_id));
    const variant = item?.variants.find(v => v.item_id === item_id);
    if (!variant || !item) return null;

    return (
        <Link
            href={`/menu/${menuItemNameToSlug(item.name)}`}
            className="flex flex-col rounded-2xl overflow-hidden shadow-md bg-white select-none no-underline max-h-[400px] aspect-auto h-full 
            hover:scale-[1.02] transition-all duration-300 cursor-pointer
            active:scale-95 active:shadow-md"
        >
            <div className="relative w-full flex-[1] h-full bg-blue-500 min-h-[200px]">
                <Image
                    src={imagePath}
                    alt={variant.name}
                    fill
                    className="object-cover h-full w-full"
                    draggable={false}
                />
            </div>
            <div className="p-3 select-none flex-[1]">
                <h2 className="text-base font-bold text-gray-900">{variant.name}</h2>
                <p className="text-xs text-gray-500 mt-1">
                    {variant.components?.map((c: Component) => c.name).join(", ")}
                </p>
            </div>
        </Link>
    );
}
