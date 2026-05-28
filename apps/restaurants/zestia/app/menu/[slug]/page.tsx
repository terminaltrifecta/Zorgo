"use client";
import { items } from "@/lib/menu"
import type { Metadata } from "next"
import { getDominantColor } from "@/app/utils/getDomColor"

import { useMenu, type MenuItem } from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";
import { notFound } from "next/navigation";
import Image from "next/image";
import Button from "@/components/Button";

const MENU_FALLBACK_IMAGE = "/images/menu.png";

function resolveImagePath(imagePath: string | null | undefined): string {
    if (!imagePath) return MENU_FALLBACK_IMAGE;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
        return imagePath;
    }
    if (imagePath.startsWith("/")) {
        return imagePath;
    }
    return `https://dhnpoxorllfdobwftkyb.supabase.co/storage/v1/object/public/${imagePath}`;
}

export default function MenuItemPage({
    params,
}: {
    params: { slug: string }
}) {
    const { items } = useMenu();
    const item = items.find(
        (entry: MenuItem) => menuItemNameToSlug(entry.name) === params.slug,
    );

    if (items.length === 0) {
        return <main className="min-h-screen bg-white" />;
    }

    if (!item) notFound();

    return (
        <main>
            <div className="relative w-full bg-white">
                <div className="grid grid-cols-1 h-[80vh] md:grid-cols-2 md:h-[50vh] bg-zestia-red-500 overflow-visible">
                    <div className="relative w-full h-[45vh] md:h-full overflow-visible">
                        <Image
                            src={resolveImagePath(item.image_path)}
                            alt={item.name}
                            fill
                            draggable="false"
                            className="object-contain object-center md:object-top [filter:drop-shadow(0_0_20px_rgba(255,255,255,0.5))]"
                        />
                    </div>

                    <div className="grid grid-rows-3 p-4 space-y-4 ">
                        <div className="row-start-1 row-span-2 flex items-center ">
                            <div className="space-y-4">
                                <div className="text-white font-extrabold text-[5vh] leading-normal">
                                    {item.name}
                                </div>
                                <div className="text-white text-[2vh] md:w-[60%] text-justify">
                                    {item.description ?? ""}
                                </div>
                            </div>
                        </div>
                        <div className="row-start-3 w-full flex md:items-start">
                            <div className="w-full md:w-[60%]">
                                <Button text={"Order Online"} url={"https://zestia.craverapp.com/"} variant="ghost" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6" />
            </div>
        </main>
    );
}
