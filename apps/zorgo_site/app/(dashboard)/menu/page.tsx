"use client";

import { useState, useEffect, useMemo } from "react";
import {
    AuthStore,
    ComponentIngredientStore,
    LocationStore,
    MenuStore,
} from "@zorgo";
import { Button } from "@headlessui/react";
import { ChefHat, Pencil, Plus } from "lucide-react";
import { openCategoryModal, openItemModal } from "@/components/ModalMounter";

export default function MenuPage() {
    // ensures user is logged in
    const user = AuthStore((state) => state.user);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const franchiseId = LocationStore((state) => state.franchiseId);

    // get items & categories from menu store
    const items = MenuStore((state) => state.items);
    const categories = MenuStore((state) => state.categories).filter(
        (c) => c.name?.trim().toLowerCase() !== "catering",
    );

    // filter & link items to categories
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        if (!franchiseId) return;

        MenuStore.getState().setFranchiseId(franchiseId);
        MenuStore.getState().start();
        ComponentIngredientStore.getState().start();
    }, [franchiseId]);

    const categorizedItems = useMemo(
        () =>
            categories.map((c) => {
                return {
                    category: c,
                    items: items.filter(
                        (i) =>
                            i.category_id === c.category_id &&
                            i.name
                                .toLowerCase()
                                .includes(searchQuery.toLowerCase()),
                    ),
                };
            }),
        [categories, items, searchQuery],
    );

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Manage Menu
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage your menu.
                    </p>
                    <Button
                        onClick={() => signInWithGoogle()}
                        className="mt-6 w-full justify-center rounded-full bg-white px-6 py-3 font-semibold text-primaryBg transition-all hover:opacity-90"
                    >
                        Log in
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex justify-between flex-col lg:flex-row gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <ChefHat className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Manage Menu
                    </div>
                    <div className="text-white/60">
                        Create categories, add items, and manage variants and
                        modifications.
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <div className="relative w-full sm:w-[320px]">
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search items…"
                            className="w-full rounded-full border border-faintWhite bg-primaryBg px-5 py-3 outline-none placeholder:text-white/40 focus:border-white/70 transition-colors"
                        />
                    </div>

                    <Button
                        onClick={() => openCategoryModal()}
                        className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                    >
                        <Plus strokeWidth={3} className="h-5 w-5" />
                        <div>New Category</div>
                    </Button>
                </div>
            </div>

            {/* a block for each category */}
            {categorizedItems.map((group) => (
                <div
                    className="flex flex-col gap-4 w-full"
                    key={group.category.category_id}
                >
                    <div className="flex gap-3 items-start sm:items-center">
                        <div className="text-2xl font-semibold tracking-tight">
                            {group.category.name}
                        </div>

                        <div className="flex gap-2">
                            <Button
                                onClick={() =>
                                    openItemModal(
                                        undefined,
                                        group.category.category_id,
                                    )
                                }
                                className="p-2 rounded-full text-white hover:bg-white hover:text-primaryBg transition-colors"
                            >
                                <Plus strokeWidth={3} width={20} height={20} />
                            </Button>

                            <Button
                                onClick={() =>
                                    openCategoryModal(
                                        group.category.category_id,
                                    )
                                }
                                className="p-2 rounded-full text-white hover:bg-white hover:text-primaryBg transition-colors"
                            >
                                <Pencil
                                    strokeWidth={2.5}
                                    width={20}
                                    height={20}
                                />
                            </Button>
                        </div>
                    </div>

                    {/* wrapper that contains all items in a category */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {group.items.length === 0 ? (
                            <div className="col-span-full rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
                                No items match your search in this category.
                            </div>
                        ) : null}
                        {group.items.map((item) => (
                            // the button card for each item
                            <Button
                                onClick={() =>
                                    openItemModal(
                                        item.base_item_id,
                                        group.category.category_id,
                                    )
                                }
                                className="flex flex-col gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px]"
                                key={item.base_item_id}
                            >
                                <div className="text-lg sm:text-xl capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                                    {item.name}
                                </div>
                                <div className="text-white opacity-50">{`${item.variants.length} variant${item.variants.length === 1 ? "" : "s"}`}</div>
                            </Button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
