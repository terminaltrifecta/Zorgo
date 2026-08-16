"use client";

import type { ReactNode } from "react";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Page wrapper + title every checkout state renders inside. */
export function CheckoutShell({
	children,
	title = "Checkout",
	slots = CHECKOUT_FORM_SLOTS,
}: {
	children: ReactNode;
	title?: ReactNode;
	slots?: CheckoutFormSlots;
}) {
	return (
		<div className={slots.shell}>
			<div className={slots.shellInner}>
				<h1 className={slots.pageTitle}>{title}</h1>
				{children}
			</div>
		</div>
	);
}
