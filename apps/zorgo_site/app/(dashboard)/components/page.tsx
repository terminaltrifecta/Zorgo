"use client";

import { InventoryStore } from "@zorgo/universal";
import { openComponentModal } from "@/components/ModalMounter";
import { Button } from "@headlessui/react";
import { Package, Plus } from "lucide-react";

export default function ComponentsPage() {
    const components = InventoryStore((state) => state.components);
    const componentTypes = InventoryStore((state) => state.componentTypes);
    const componentsLoaded = InventoryStore((state) => state.componentsLoaded);

    if (!componentsLoaded || !componentTypes) {
        return (
            <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6">
                <p className="text-white/60">Loading...</p>
            </div>
        );
    }

    const groupedComponents = componentTypes
        .map((componentType) => ({
            componentType,
            components: components.filter(
                (c) => c.component_type_id === componentType.id,
            ),
        }))
        .filter((g) => g.components.length > 0);

    const isEmpty = components.length === 0;

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex justify-between flex-col lg:flex-row gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <Package className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Components
                    </div>
                    <div className="text-white/60">
                        Define components and prep recipes for your menu.
                    </div>
                </div>

                <Button
                    onClick={() => openComponentModal()}
                    className="flex justify-center items-center gap-2 self-start rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                >
                    <Plus strokeWidth={3} className="h-5 w-5" />
                    <div>Create component</div>
                </Button>
            </div>

            {isEmpty ? (
                <div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
                    No components yet. Create a component to define prep recipes
                    for your menu.
                </div>
            ) : (
                groupedComponents.map((group) => (
                    <div
                        className="flex flex-col gap-4 w-full"
                        key={group.componentType.id}
                    >
                        <div className="text-2xl font-semibold tracking-tight">
                            {group.componentType.type_name}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {group.components.map((component) => {
                                const isMadeToOrder =
                                    component.prep_ahead === false;
                                return (
                                    <Button
                                        key={component.id}
                                        onClick={() =>
                                            openComponentModal(component)
                                        }
                                        className="flex flex-col gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px] text-left"
                                    >
                                        <div className="text-lg sm:text-xl capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                                            {component.name}
                                        </div>
                                        <div className="text-white opacity-50">
                                            {isMadeToOrder
                                                ? "Made to Order"
                                                : "Prepped Ahead"}
                                        </div>
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                ))
            )}
        </div>
    );
}
