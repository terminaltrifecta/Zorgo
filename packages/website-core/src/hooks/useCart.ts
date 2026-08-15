"use client";

import { useMemo } from "react";
import type { OrderItem } from "@zorgo/universal/interfaces";
import { CartStore, WebsiteCoreStore, useCartTotals } from "@zorgo/universal/store";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";

export function useCart() {
	const apiKey = WebsiteCoreStore((state) => state.token);
	const workingOrder = CartStore((state) => state.workingOrder);
	const store = CartStore.getState();

	// discount applies before tax and service fee — this used to total an
	// undiscounted subtotal while the order summary beside it discounted one
	const { subtotal, discount, tax, serviceFee, total } = useCartTotals();
	const itemCount = useMemo(
		() =>
			workingOrder.items.reduce((sum, item) => sum + item.quantity, 0),
		[workingOrder.items]
	);

	return {
		items: workingOrder.items,
		subtotal,
		discount,
		tax,
		serviceFee,
		total,
		itemCount,
		isEmpty: workingOrder.items.length === 0,
		addItem: store.addItem,
		removeItem: store.removeItem,
		updateItem: store.updateItem,
		getItemTotal: (item: OrderItem) => calculateItemPrice(item),
		resetCart: () => { store.resetOrder(); store.setOrderType(2); },
		setCustomer: store.setCustomer,
		customer: workingOrder.customer,
		setLocationId: store.setLocationId,
		setOrderType: store.setOrderType,
		applyCateringPreflight: store.applyCateringPreflight,
		setTimeRequested: store.setTimeRequested,
		getOrder: () => workingOrder,
		setPromoCode: store.setPromoCode,
		setTip: store.setTip,
		promoCode: workingOrder.promo_code,
		tip: CartStore((state) => state.selectedTip),
		resolveShortUrl: (slug: string) =>
			store.setCartFromURL(slug, apiKey),
	};
}
