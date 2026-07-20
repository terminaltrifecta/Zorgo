"use client";
import { useMenu, useHydrateMenu } from "@zorgo/next";
import {
    GridMenu,
    AccordionMenu,
    type GridMenuItemClasses,
} from "@zorgo/next/components";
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
        <div className="p-8 md:p-16">
            <div className="max-w-4xl mx-auto">
                <h1 className="text-4xl font-extrabold text-primary text-center mb-8">
                    Our Menu
                </h1>
                <AccordionMenu items={items} categories={categories} />
            </div>
            {/*
            <GridMenu
                items={items}
                categories={categories}
            />*/}
        </div>
    );
}
