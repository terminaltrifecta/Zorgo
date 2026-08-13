"use client";

import type { CustomizationRule } from "@zorgo/universal/interfaces";
import { CLIENT_ITEM_FORM_SLOTS, money, type ClientItemFormSlots } from "./classes";

/** Add-to-cart button: names the first unmet rule, otherwise the price. */
export function SubmitButton({
    canSubmit,
    unmetRule,
    price,
    salePrice,
    isEditMode,
    onSubmit,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    canSubmit: boolean;
    unmetRule?: CustomizationRule | null;
    price: number;
    salePrice?: number | null;
    isEditMode?: boolean;
    onSubmit: () => void;
    slots?: ClientItemFormSlots;
}) {
    return (
        <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmit}
            className={slots.submitButton}
        >
            {unmetRule
                ? `Choose ${unmetRule.group_name}`
                : `${isEditMode ? "Save changes" : "Add to cart"} — ${money(salePrice ?? price)}`}
        </button>
    );
}
