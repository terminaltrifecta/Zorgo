"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	OrderStatus,
	deriveApproval,
	type OrderStatusItemClasses,
} from "@zorgo/universal/components/OrderStatus";
import { OrderItemized, type OrderItemizedItemClasses } from "@zorgo/universal/components/OrderItemized";
import type { Capability } from "@zorgo/universal/capabilities";
import type { DetailedOrder } from "@zorgo/universal/interfaces";
import { Section } from "./Section";

export interface OrderPanelClasses {
	root: string;
	header: string;
	headerMeta: string;
	body: string;
	nextStep: string;
	link: string;
}

export type OrderPanelItemClasses = Partial<OrderPanelClasses>;

/** Plain chrome built from the portable theme tokens every @zorgo/next site's branding.css
 *  defines, so a site that passes nothing still gets a working, on-brand-colored card. */
export const ORDER_PANEL_DEFAULT_ITEM_CLASSES: OrderPanelClasses = {
	root: "overflow-hidden rounded-3xl bg-background-recessed",
	// No brand background here — a site's own h1 styling often already colors headings
	// with `text-primary` (see almasgoof's globals.css), and a bg-primary band behind
	// that reads as brand-on-brand. Let the card's own background carry this row.
	header: "flex flex-col gap-1 px-6 py-6 sm:flex-row sm:items-baseline sm:justify-between sm:px-10",
	headerMeta: "text-sm font-black uppercase tracking-wider",
	body: "flex flex-col gap-8 px-6 py-8 sm:px-10 sm:py-10",
	nextStep: "text-foreground/80",
	link: "font-bold text-primary underline underline-offset-4",
};

export function mergeOrderPanelItemClasses(overrides?: OrderPanelItemClasses): OrderPanelClasses {
	const slots = Object.fromEntries(Object.entries(overrides ?? {}).filter(([, value]) => value !== undefined));
	return { ...ORDER_PANEL_DEFAULT_ITEM_CLASSES, ...slots };
}

export interface OrderPanelProps {
	/** Already run through `forCustomer()` (exported from `@zorgo/next`) — never pass a raw
	 *  API response straight through, or staff attribution ships to the browser. */
	order: DetailedOrder;
	/** What the server resolved this link's holder can do — `[]` for a customer. */
	capabilities: Capability[];
	/**
	 * The link's token. Leave unset for a design-preview render with no backend behind it —
	 * the confirm button reports that instead of posting nowhere, and the PDF link is hidden.
	 */
	token?: string;
	reference: string;
	/** Per-slot Tailwind classes for this panel's own chrome. Omitted slots keep the
	 *  portable-token defaults above. */
	itemClasses?: OrderPanelItemClasses;
	/** Forwarded to the embedded `OrderStatus`. */
	orderStatusItemClasses?: OrderStatusItemClasses;
	/** Forwarded to the embedded `OrderItemized`. */
	orderItemizedItemClasses?: OrderItemizedItemClasses;
}

/**
 * What happens next, keyed to the approval state the events derive to. `OrderStatus`
 * states the fact ("Confirmed on Aug 27, 12:31 PM"); this says what the reader should do
 * about it, which is the question that actually brought them here from an email.
 *
 * "rejected" covers a cancellation *and* a failed charge — deriveApproval folds both
 * into one state — so the copy claims nothing about money either way. The timeline
 * says which of the two happened.
 */
const NEXT_STEP = {
	requested:
		"We have your order. Someone at the restaurant reviews every catering order by hand, and you'll get an email the moment yours is confirmed.",
	confirmed:
		"You're all set. Your card has been charged and the kitchen has this order on the schedule. There is nothing else for you to do.",
	rejected: "This order isn't going ahead. If that's a surprise, give the restaurant a call and we'll sort it out.",
} as const;

export function OrderPanel({
	order,
	capabilities,
	token,
	reference,
	itemClasses,
	orderStatusItemClasses,
	orderItemizedItemClasses,
}: OrderPanelProps) {
	const router = useRouter();
	const [confirming, setConfirming] = useState(false);
	const [confirmError, setConfirmError] = useState<string | null>(null);
	const slots = mergeOrderPanelItemClasses(itemClasses);

	async function handleConfirm() {
		if (!token) {
			setConfirmError("This is the design preview. Nothing was confirmed.");
			return;
		}
		setConfirming(true);
		setConfirmError(null);
		try {
			// The one confirm path a link holder can reach: it sits ahead of the API's
			// session middleware and re-resolves the token's own live capabilities, so
			// there is nothing to gate here beyond showing the button.
			const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/catering/confirm`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ token }),
				cache: "no-store",
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
			router.refresh();
		} catch (err) {
			setConfirmError(err instanceof Error ? err.message : "Could not confirm this order.");
		} finally {
			setConfirming(false);
		}
	}

	const approval = deriveApproval(order);
	const meta = [order.is_catering && "Catering", order.location_name].filter(Boolean).join(" · ");

	// While an order is awaiting approval OrderStatus's own line already reads "Awaiting
	// approval." directly under a pill that reads AWAITING APPROVAL. Once it resolves the
	// line earns its place, because it carries the date the pill doesn't.
	const statusSlots =
		approval?.status === "requested"
			? { ...orderStatusItemClasses, approval: "hidden" }
			: orderStatusItemClasses;

	return (
		<Section eyebrow="Order status">
			<div className="flex flex-col gap-8">
				<div className={slots.root}>
					<div className={slots.header}>
						<h1>Order {reference}</h1>
						{meta && <p className={slots.headerMeta}>{meta}</p>}
					</div>

					<div className={slots.body}>
						<OrderStatus
							order={order}
							can={(capability) => capabilities.includes(capability)}
							onConfirm={handleConfirm}
							confirming={confirming}
							confirmError={confirmError}
							itemClasses={statusSlots}
						/>
						<OrderItemized order={order} itemClasses={orderItemizedItemClasses} />
					</div>
				</div>

				<div className="flex max-w-prose flex-col items-start gap-3">
					<p className={slots.nextStep}>
						{approval ? NEXT_STEP[approval.status] : "Here's where this order stands."}
					</p>
					{/* Token-gated route (?token=) — a plain link works here with no client-side
					    fetch. Absent in the design preview, which has no token and nothing behind
					    this link to fetch. */}
					{token && (
						<a
							href={`${process.env.NEXT_PUBLIC_API_BASE_URL}/catering/order/${order.order_id}/pdf?token=${encodeURIComponent(token)}`}
							className={slots.link}
						>
							Download receipt (PDF)
						</a>
					)}
					<Link href="/locations" className={slots.link}>
						Find your restaurant&rsquo;s number
					</Link>
				</div>
			</div>
		</Section>
	);
}
