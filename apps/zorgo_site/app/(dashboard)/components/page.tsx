"use client";

import { openComponentModal } from "@/components/ModalMounter";
import { ComponentIngredientStore, LocationStore } from "@zorgo";
import { Button } from "@headlessui/react";
import { Package, Plus } from "lucide-react";
import React, { useEffect, useMemo } from "react";

export default function Page() {
    const franchiseId = LocationStore((state) => state.franchiseId);
    const components = ComponentIngredientStore((state) => state.components);
    const componentTypes = ComponentIngredientStore(
        (state) => state.componentTypes,
    );

    useEffect(() => {
        if (!franchiseId) return;
        // StoreMounter starts this already; this keeps the page resilient.
        ComponentIngredientStore.getState().start();
    }, [franchiseId]);

    const groupedComponents = useMemo(() => {
        if (!components || !componentTypes) return [];
        return componentTypes
            .map((componentType) => ({
                componentType,
                components: components.filter(
                    (component) =>
                        component.component_type_id === componentType.id,
                ),
            }))
            .filter((g) => g.components.length > 0);
    }, [components, componentTypes]);

    if (!franchiseId) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="animate-pulse text-white/60">
                    Loading franchise data...
                </div>
            </div>
        );
    }

    if (!components || !componentTypes) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="animate-pulse text-white/60">
                    Loading components...
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex justify-between flex-col lg:flex-row lg:items-start gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <Package className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Manage Components
                    </div>
                    <div className="text-white/60">
                        Create and manage reusable ingredients used across your
                        menu items.
                    </div>
                </div>
                <Button
                    onClick={() => openComponentModal()}
                    className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                >
                    <Plus strokeWidth={3} className="h-5 w-5" />
                    <div>Add Component</div>
                </Button>
            </div>

            {groupedComponents.length === 0 ? (
                <div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-6 text-white/60">
                    No components found yet. Create your first component to get
                    started.
                </div>
            ) : (
                groupedComponents.map((group) => (
                    <div
                        className="flex flex-col gap-4 w-full"
                        key={group.componentType.id}
                    >
                        <div className="flex gap-3 items-center">
                            <div className="text-2xl font-semibold tracking-tight">
                                {group.componentType.type_name}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6 gap-4">
                            {group.components.map((component) => (
                                <Button
                                    onClick={() => openComponentModal(component)}
                                    className="flex flex-col items-start gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px]"
                                    key={component.id}
                                >
                                    <div className="text-lg sm:text-xl font-semibold tracking-tight capitalize text-ellipsis line-clamp-2">
                                        {component.name}
                                    </div>
                                    <div className="text-white/50 text-sm">
                                        Click to edit
                                    </div>
                                </Button>
                            ))}
                        </div>
                    </div>
                ))
            )}
        </div>
    );
}
