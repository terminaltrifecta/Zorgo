"use client";
import { useMenu, GridMenu, type GridMenuItemClasses } from "@zorgo/next";

export default function MenuPage() {
    const { items, categories } = useMenu();

    const itemClasses: GridMenuItemClasses = {
        baseContainer: "py-16",
    };

    return (
        <div className="p-8 md:p-16">
            <GridMenu
                items={items}
                categories={categories}
                itemClasses={itemClasses}
            />
        </div>
    );
}
