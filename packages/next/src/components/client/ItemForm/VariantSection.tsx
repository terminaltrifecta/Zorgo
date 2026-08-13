"use client";

import type { ItemVariant } from "@zorgo/universal/interfaces";
import { OptionButton } from "./OptionButton";
import { CLIENT_ITEM_FORM_SLOTS, money, type ClientItemFormSlots } from "./classes";

/** Size / variant picker. Renders nothing when there is only one variant. */
export function VariantSection({
    variants,
    variant,
    setVariant,
    title = "Variants",
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    variants: ItemVariant[];
    variant: ItemVariant;
    setVariant: (variant: ItemVariant) => void;
    title?: string;
    slots?: ClientItemFormSlots;
}) {
    if (variants.length <= 1) return null;

    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{title}</h2>
            <div className={slots.optionsRow}>
                {variants.map((v) => (
                    <OptionButton
                        key={v.item_id}
                        label={v.name}
                        subtext={money(v.price)}
                        selected={v.item_id === variant.item_id}
                        onClick={() => setVariant(v)}
                        slots={slots}
                    />
                ))}
            </div>
        </div>
    );
}
