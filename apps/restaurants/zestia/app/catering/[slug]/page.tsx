"use client";

import { useGetCateringMenu, type MenuItem } from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";
import { notFound } from "next/navigation";
import Image from "next/image";
import Button from "@/components/Button";

const CATERING_FALLBACK_IMAGE = "/images/catering.png";

function resolveImagePath(imagePath: string | null | undefined): string {
    if (!imagePath) return CATERING_FALLBACK_IMAGE;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
        return imagePath;
    }
    if (imagePath.startsWith("/")) {
        return imagePath;
    }
    return `https://dhnpoxorllfdobwftkyb.supabase.co/storage/v1/object/public/${imagePath}`;
}

function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
}

export default function CateringItemPage({
    params,
}: {
    params: { slug: string }
}) {
    const { items } = useGetCateringMenu();
    const item = items.find(
        (entry: MenuItem) => menuItemNameToSlug(entry.name) === params.slug,
    );

    if (items.length === 0) {
        return <main className="min-h-screen bg-stone-50" />;
    }

    if (!item) notFound();

    const primaryPrice = item.variants?.[0]?.price ?? 0;

    return (
        <main className="bg-stone-50 min-h-screen">
            <div className="relative w-full h-[55vh] md:h-[65vh] bg-zestia-red-500 overflow-hidden">
                <Image
                    src={resolveImagePath(item.image_path)}
                    alt={item.name}
                    fill
                    draggable={false}
                    className="object-cover object-center opacity-60 pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12">
                    <h1 className="text-white font-extrabold text-4xl md:text-6xl leading-tight drop-shadow-lg max-w-3xl">
                        {item.name}
                    </h1>
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-6 md:px-12 py-12 space-y-12">
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 bg-white rounded-2xl border border-stone-200 shadow-sm p-6 flex flex-col gap-1">
                        <span className="text-zestia-red-500 font-extrabold text-3xl">
                            {formatPrice(primaryPrice)}
                        </span>
                        <span className="text-stone-400 text-sm">
                            {item.per_person ? "per person" : "starting at"}
                        </span>
                    </div>
                </div>

                {item.description && (
                    <div className="space-y-3">
                        <h2 className="text-zestia-red-500 font-extrabold text-xl uppercase tracking-wide">
                            {item.per_person ? "What's included" : "About this item"}
                        </h2>
                        <div className="h-[2px] bg-zestia-red-100 w-16" />
                        <p className="text-stone-600 text-lg leading-relaxed whitespace-pre-line">
                            {item.description}
                        </p>
                    </div>
                )}

                <div className="flex flex-col sm:flex-row gap-4 pt-2">
                    <div className="w-full sm:w-64">
                        <Button text="Place your order" url="https://zestia.craverapp.com/" />
                    </div>
                </div>

                <div>
                    <h3 className="font-normal text-zestia-gray-500 text-[1.5vh] italic whitespace-pre-line">
                        {`   *minimum party size of 10. contact to inquire about our volume discounts\n*questions about catering or have a special request? contact any of our stores and we'll work to accomodate you!`}
                    </h3>
                </div>
            </div>
        </main>
    );
}
