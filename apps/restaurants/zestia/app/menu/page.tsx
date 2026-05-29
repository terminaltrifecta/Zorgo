"use client";
import Title from "../../components/layout/Title"
import { useMenu, useLocation } from "@zorgo-website-core"
import { useEffect, useState } from "react"
import { Category, Location, MenuItem } from "@zorgo/universal/interfaces"
import LocationSelectionPopup from "@/components/LocationSelectionPopup";
import ItemCard from "./components/ItemCard";
import { useRouter } from "next/navigation";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
const MENU_FALLBACK_IMAGE = "/images/menu.png";


export default function MenuPage() {
    const { categories, items } = useMenu();
    const { selectedLocation, locations, setSelectedLocation } = useLocation(true);
    const [showLocationSelectionPopup, setShowLocationSelectionPopup] = useState(false);

    // keep popup visibility in sync with selected location
    useEffect(() => {
        setShowLocationSelectionPopup(!selectedLocation);
    }, [selectedLocation])


    return (
        <>
            {showLocationSelectionPopup && (
                <LocationSelectionPopup
                    locations={locations}
                    onSelect={(location: Location) => {
                        setSelectedLocation(location);
                        setShowLocationSelectionPopup(false);
                    }}
                />
            )}
            <div className="w-full">
                <Title title="Our Menu" image="/images/menu.png" />
            </div>
            <Menu categories={categories} items={items} />
        </>
    )
}

function Menu({ categories, items }: { categories: Category[], items: MenuItem[] }) {
    const router = useRouter();

    return (
        <div className="w-full">
            {categories.map((category) => {
                const categoryItems = items.filter(
                    (item) => item.category_id === category.category_id,
                );

                return (
                    <div key={category.category_id}>
                        <div className="text-zestia-red-500 font-extrabold text-[4vh] leading-tight p-12">
                            {category.name}
                        </div>
                        <div
                            className="
                                grid grid-cols-2 gap-4 px-4
                                md:grid-cols-3 md:gap-4 md:overflow-x-visible md:cursor-default md:px-8 md:pb-8
                                lg:grid-cols-5
                            "
                        >
                            {categoryItems.length > 0 ? (
                                categoryItems.map((item) => (
                                    <div key={item.base_item_id} className="w-full aspect-[2/3]">
                                        <ItemCard
                                            name={item.name}
                                            img={item.image_path || MENU_FALLBACK_IMAGE}
                                            ingredients={item.description || ""}
                                            onClick={() => {
                                                router.push(`/menu/${menuItemNameToSlug(item.name)}`);
                                            }}
                                            className="w-full h-full"
                                        />
                                    </div>
                                ))
                            ) : (
                                <p className="text-gray-400 italic px-4 col-span-full">Coming soon...</p>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    )
}


