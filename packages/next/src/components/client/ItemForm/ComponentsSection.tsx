"use client";

import type { ItemVariant, OrderItem } from "@zorgo/universal/interfaces";
import type { PortionScheme } from "@zorgo/universal/schemas";
import { portionLabel } from "@zorgo/universal/utils/portionUtils";
import { OptionButton } from "./OptionButton";
import { CLIENT_ITEM_FORM_SLOTS, type ClientItemFormSlots } from "./classes";

/**
 * What the variant already includes, each togglable on or off — for the whole
 * item, or for whichever section is being edited ("no cheese on the left").
 */
export function ComponentsSection({
    variant,
    draft,
    setComponentServings,
    activeSection = null,
    divisions = 1,
    scheme,
    title = "Includes",
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    variant: ItemVariant;
    draft?: OrderItem | null;
    setComponentServings: (
        componentId: number,
        servings: number,
        portion?: string | null,
    ) => void;
    /** Section being edited; null = the whole item. */
    activeSection?: number | null;
    divisions?: number;
    /** Names the section a removal applies to. */
    scheme?: PortionScheme | null;
    title?: string;
    slots?: ClientItemFormSlots;
}) {
    const components = variant.components ?? [];
    if (components.length === 0) return null;

    const portion = activeSection != null ? `${activeSection}/${divisions}` : null;

    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{title}</h2>
            <div className={slots.optionsRow}>
                {components.map((component) => {
                    const defaultServings = component.servings_per_item ?? 1;
                    // the row for the section being edited, falling back to the
                    // whole-item row when this component isn't split
                    const rows = (draft?.components ?? []).filter(
                        (c) => c.id === component.id,
                    );
                    const row =
                        rows.find((c) => c.portion === portion) ??
                        rows.find((c) => !c.portion);
                    const servings = row?.quantity_servings ?? defaultServings;
                    const selected = servings > 0;
                    // removed from somewhere else, while the whole item is shown
                    const removedElsewhere =
                        !portion && rows.some((c) => c.quantity_servings === 0);

                    return (
                        <OptionButton
                            key={component.id}
                            label={component.name}
                            subtext={
                                removedElsewhere && scheme
                                    ? `No ${component.name.toLowerCase()} on ${rows
                                          .filter((c) => c.quantity_servings === 0)
                                          .map((c) =>
                                              portionLabel(c.portion, scheme).toLowerCase(),
                                          )
                                          .join(", ")}`
                                    : undefined
                            }
                            selected={selected}
                            onClick={() =>
                                setComponentServings(
                                    component.id,
                                    selected ? 0 : defaultServings,
                                    portion,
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
