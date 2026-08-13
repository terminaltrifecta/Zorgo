"use client";

import type { ItemVariant, OrderItem } from "@zorgo/universal/interfaces";
import { OptionButton } from "./OptionButton";
import { CLIENT_ITEM_FORM_SLOTS, type ClientItemFormSlots } from "./classes";

/** What the variant already includes, each togglable on or off. */
export function ComponentsSection({
    variant,
    draft,
    setComponentServings,
    title = "Includes",
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    variant: ItemVariant;
    draft?: OrderItem | null;
    setComponentServings: (componentId: number, servings: number) => void;
    title?: string;
    slots?: ClientItemFormSlots;
}) {
    const components = variant.components ?? [];
    if (components.length === 0) return null;

    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{title}</h2>
            <div className={slots.optionsRow}>
                {components.map((component) => {
                    const defaultServings = component.servings_per_item ?? 1;
                    const servings =
                        draft?.components?.find((c) => c.id === component.id)
                            ?.quantity_servings ?? defaultServings;
                    const selected = servings > 0;
                    return (
                        <OptionButton
                            key={component.id}
                            label={component.name}
                            selected={selected}
                            onClick={() =>
                                setComponentServings(
                                    component.id,
                                    selected ? 0 : defaultServings,
                                )
                            }
                            slots={slots}
                        />
                    );
                })}
            </div>
        </div>
    );
}
