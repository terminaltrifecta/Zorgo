"use client";

import { useMemo, useEffect, useState } from "react";
import {
    Combobox,
    ComboboxButton,
    ComboboxInput,
    ComboboxOption,
    ComboboxOptions,
    Input,
} from "@headlessui/react";
import { ChevronDown } from "lucide-react";
import type { Component } from "@zorgo";
import { ComponentIngredientStore, useModalStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";

interface ComponentModalProps {
    component?: Component;
}

export function ComponentModal({ component }: ComponentModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);
    const addComponent = ComponentIngredientStore(
        (state) => state.addComponent,
    );
    const updateComponent = ComponentIngredientStore(
        (state) => state.updateComponent,
    );
    const deleteComponent = ComponentIngredientStore(
        (state) => state.deleteComponent,
    );

    const workingComponent = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Component | undefined;

    const componentTypes = ComponentIngredientStore(
        (state) => state.componentTypes,
    );

    const [query, setQuery] = useState("");

    const isNew = !component;

    // Initialize workingData when stack has no working data yet
    useEffect(() => {
        if (!workingComponent) {
            const fresh = component ?? createDefaultComponent();
            setWorkingData(fresh);
        }
    }, [component, setWorkingData, workingComponent]);

    const filteredTypes = useMemo(() => {
        if (!query) return componentTypes;
        return componentTypes.filter((t) =>
            t.type_name.toLowerCase().includes(query.toLowerCase()),
        );
    }, [componentTypes, query]);

    const isModified = useMemo(() => {
        if (!workingComponent) return false;
        if (isNew) return true;
        return JSON.stringify(workingComponent) !== JSON.stringify(component);
    }, [workingComponent, component, isNew]);

    const isValid = useMemo(() => {
        if (!workingComponent) return false;
        return (
            workingComponent.name.trim().length > 0 &&
            workingComponent.component_type_id > 0
        );
    }, [workingComponent]);

    const handleSave = () => {
        if (!isValid) return;
        if (component && workingComponent) {
            updateComponent(workingComponent!);
        } else if (workingComponent) {
            addComponent(workingComponent!);
        }

        goBack();
    };

    function handleDelete() {
        if (workingComponent) {
            deleteComponent(workingComponent.id);
        }
        goBack();
    }

    if (!workingComponent) return null;

    return (
        <ModalBase
            title={isNew ? "New Component" : "Edit Component"}
            description="Configure the component details."
            saveLabel={isModified ? "Save and Exit" : "Exit"}
            onSave={handleSave}
            saveDisabled={!isValid}
            onDelete={component ? handleDelete : undefined}
        >
            <div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
                <div className="font-bold text-xl">Basic Info</div>

                {/* Name Input */}
                <div className="grid gap-2">
                    <div className="text-white/60">Name</div>
                    <Input
                        type="text"
                        placeholder="e.g. Chicken"
                        value={workingComponent.name}
                        onChange={(e) =>
                            setWorkingData({
                                ...workingComponent,
                                name: e.target.value,
                            })
                        }
                        className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    />
                </div>

                {/* Component Type Combobox */}
                <div className="grid gap-2">
                    <div className="text-white/60">Component Type</div>
                    <Combobox
                        as="div"
                        className="relative"
                        value={workingComponent.component_type_id}
                        onChange={(id: number | null) => {
                            if (id) {
                                setWorkingData({
                                    ...workingComponent,
                                    component_type_id: id,
                                });
                            }
                        }}
                        onClose={() => setQuery("")}
                    >
                        <ComboboxInput
                            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none data-[focus]:border-faintWhite transition-colors"
                            aria-label="Component Type"
                            displayValue={(id: number) =>
                                componentTypes.find((t) => t.id === id)
                                    ?.type_name ?? ""
                            }
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search component types..."
                        />
                        <ComboboxButton className="group absolute inset-y-0 right-8 flex items-center text-white/50">
                            <ChevronDown className="h-5 w-5" />
                        </ComboboxButton>
                        <ComboboxOptions
                            anchor="bottom start"
                            className="w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white"
                        >
                            {filteredTypes.length === 0 && query !== "" ? (
                                <div className="relative cursor-default select-none p-4 text-white/70">
                                    Nothing found.
                                </div>
                            ) : (
                                filteredTypes.map((type) => (
                                    <ComboboxOption
                                        key={type.id}
                                        value={type.id}
                                        className="cursor-default items-center rounded-xl p-4 select-none data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70"
                                    >
                                        {type.type_name}
                                    </ComboboxOption>
                                ))
                            )}
                        </ComboboxOptions>
                    </Combobox>
                </div>
            </div>
        </ModalBase>
    );
}

function createDefaultComponent(): Component {
    return {
        id: 0,
        name: "",
        component_type_id: 0,
    };
}
