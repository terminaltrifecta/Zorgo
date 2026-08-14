"use client";

import { Minus, Pencil, Plus } from "lucide-react";
import { useCart, useModal } from "@zorgo/universal/hooks/hooks";
import type { OrderItem } from "@zorgo/universal/interfaces";
import { cn, money } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** One cart line: selections, price, edit + quantity controls. */
export function OrderLine({
	item,
	index,
	onRemove,
	slots = CHECKOUT_FORM_SLOTS,
}: {
	item: OrderItem;
	index: number;
	onRemove: () => void;
	slots?: CheckoutFormSlots;
}) {
	const { open } = useModal();
	const { updateItem, getItemTotal } = useCart();

	// Read straight from the store item so edits (from the pencil modal) and
	// quantity changes stay reactive — no local hook state to drift out of sync.
	const setQuantity = (next: number) =>
		next < 1 ? onRemove() : updateItem({ ...item, quantity: next }, index);

	const added = (item.selections ?? []).flatMap((rs) =>
		rs.selections.map((s) => s.name),
	);
	const removed = (item.components ?? [])
		.filter((c) => c.quantity_servings === 0)
		.map((c) => c.name);

	return (
		<div className={cn(slots.cartLine, slots.surface)}>
			<div className="flex flex-col gap-1 flex-1 min-w-0">
				<p className={slots.cartLineName}>{item.name}</p>
				{added.length > 0 && (
					<p className={slots.cartLineSelection}>
						Add {added.join(", ")}
					</p>
				)}
				{removed.length > 0 && (
					<p className={slots.cartLineSelection}>
						Remove {removed.join(", ")}
					</p>
				)}
				{item.comments && (
					<p className={slots.cartLineSelection}>
						Comments: {item.comments}
					</p>
				)}
				<p className={slots.cartLinePrice}>{money(getItemTotal(item))}</p>
			</div>

			<div className={slots.cartLineControls}>
				<button
					type="button"
					aria-label="Edit item"
					className={slots.incrementButton}
					onClick={() =>
						open("EDIT_ITEM_MODAL", {
							baseItemId: item.base_item_id,
							seed: item,
							editIndex: index,
						})
					}
				>
					<Pencil className="w-5 h-5" />
				</button>
				<button
					type="button"
					className={slots.incrementButton}
					onClick={() => setQuantity(item.quantity - 1)}
				>
					<Minus className="w-5 h-5" />
				</button>
				<p className={slots.cartLineQuantity}>{item.quantity}</p>
				<button
					type="button"
					className={slots.incrementButton}
					onClick={() => setQuantity(item.quantity + 1)}
				>
					<Plus className="w-5 h-5" />
				</button>
			</div>
		</div>
	);
}

/** Every line in the cart. */
export function OrderLines({
	slots = CHECKOUT_FORM_SLOTS,
}: {
	slots?: CheckoutFormSlots;
}) {
	const { items, removeItem } = useCart();

	return (
		<div className={slots.cartList}>
			{items.map((item, index) => (
				<OrderLine
					key={`${item.item_id}-${index}`}
					item={item}
					index={index}
					onRemove={() => removeItem(index)}
					slots={slots}
				/>
			))}
		</div>
	);
}
