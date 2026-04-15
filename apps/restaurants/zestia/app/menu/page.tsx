"use client";
import Title from "../../components/layout/Title"
import CategoryCarousel from "./components/Carousel"
import { useMenu, type MenuItem, type Category } from "@zorgo-website-core"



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

export default function MenuPage() {
    const { categories, items } = useMenu();

    return (
        <>
            <div className="w-full">
                <Title title="Our Menu" image="/images/menu.png" />
            </div>

            <div className="w-full">
                {categories.map((category: Category) => {
                    const itemList = items
                        .filter((item: MenuItem) => item.category_id === category.category_id)
                        .map((item: MenuItem) => ({
                            name: item.name,
                            ingredients: item.description ?? "",
                            image: resolveImagePath(item.image_path),
                        }));

                    return (
                        <CategoryCarousel
                            key={category.category_id}
                            category={category.name}
                            itemList={itemList}
                        />
                    );
                })}
            </div>
        </>
    )
}
