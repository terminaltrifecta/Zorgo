"use client";

import { CLIENT_ITEM_FORM_SLOTS, type ClientItemFormSlots } from "./classes";

/** Free-text special instructions. */
export function CommentsSection({
    comments,
    setComments,
    title = "Comments",
    placeholder = "Special instructions...",
    rows = 2,
    slots = CLIENT_ITEM_FORM_SLOTS,
}: {
    comments: string;
    setComments: (comments: string) => void;
    title?: string;
    placeholder?: string;
    rows?: number;
    slots?: ClientItemFormSlots;
}) {
    return (
        <div className={slots.section}>
            <h2 className={slots.sectionTitle}>{title}</h2>
            <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder={placeholder}
                className={slots.commentsTextarea}
                rows={rows}
            />
        </div>
    );
}
