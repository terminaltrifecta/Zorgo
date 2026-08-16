"use client";

import { Minus, Plus } from "lucide-react";
import { CLIENT_ITEM_FORM_SLOTS, type ClientItemFormSlots } from "./classes";

/** Line quantity stepper. The hook already floors quantity at 1. */
export function QuantitySection({
    quantity,
    setQuantity,
    title = "How many?",
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    quantity: number;
    setQuantity: (next: number | ((current: number) => number)) => void;
    title?: string;
    slots?: ClientItemFormSlots;
}) {
    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{title}</h2>
            <div className={slots.quantityRow}>
                <button
                    type="button"
                    className={slots.incrementButton}
                    onClick={() => setQuantity((q) => q - 1)}
                >
                    <Minus className="h-4 w-4" />
                </button>
                <p className={slots.servingsValue}>{quantity}</p>
                <button
                    type="button"
                    className={slots.incrementButton}
                    onClick={() => setQuantity((q) => q + 1)}
                >
                    <Plus className="h-4 w-4" />
                </button>
            </div>
        </div>
    );
}
