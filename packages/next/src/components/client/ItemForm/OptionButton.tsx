"use client";

import { CLIENT_ITEM_FORM_SLOTS, cn, type ClientItemFormSlots } from "./classes";

export function OptionButton({
    label,
    subtext,
    selected,
    onClick,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    label: string;
    subtext?: string;
    selected: boolean;
    onClick: () => void;
    slots?: ClientItemFormSlots;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                slots.optionButton,
                selected
                    ? slots.optionButtonSelected
                    : slots.optionButtonUnselected,
            )}
        >
            <span className={slots.optionButtonLabel}>{label}</span>
            {subtext && (
                <span className={slots.optionButtonUpcharge}>{subtext}</span>
            )}
        </button>
    );
}
