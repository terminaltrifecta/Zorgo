"use client";

import type { ReactNode } from "react";
import { cn } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Terminal states: empty cart, payment result, errors, location prompt. */
export function StatusPanel({
	title,
	message,
	action,
	tone = "default",
	slots = CHECKOUT_FORM_SLOTS,
}: {
	title: string;
	message?: string;
	action: ReactNode;
	tone?: "default" | "error";
	slots?: CheckoutFormSlots;
}) {
	return (
		<div className={cn(slots.statusPanel, slots.surface)}>
			<h2 className={slots.statusTitle}>{title}</h2>
			{message && (
				<p
					className={
						tone === "error"
							? slots.statusMessageError
							: slots.statusMessage
					}
				>
					{message}
				</p>
			)}
			<div className={slots.statusActions}>{action}</div>
		</div>
	);
}
