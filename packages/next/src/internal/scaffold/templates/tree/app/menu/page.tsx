"use client";
import { useMenu, useHydrateMenu } from "@zorgo/next";
import { GridMenu, type GridMenuItemClasses } from "@zorgo/next/components";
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
