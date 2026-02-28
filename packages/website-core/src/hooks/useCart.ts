"use client";

import { useMemo } from "react";
import type { OrderItem } from "@zorgo/universal/interfaces";
import { CartStore } from "@zorgo/universal/store";
import { calculateOrderTotal, calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { useZorgoContext } from "../components/ZorgoProvider";

export function useCart() {
	const { apiKey } = useZorgoContext();
	const workingOrder = CartStore((state) => state.workingOrder);
	const store = CartStore.getState();

	const total = useMemo(
		() => calculateOrderTotal(workingOrder),
		[workingOrder]
	);
	const itemCount = useMemo(
		() =>
			workingOrder.items.reduce((sum, item) => sum + item.quantity, 0),
		[workingOrder.items]
	);

	return {
		items: workingOrder.items,
		total,
		itemCount,
		isEmpty: workingOrder.items.length === 0,
		addItem: store.addItem,
		removeItem: store.removeItem,
		updateItem: store.updateItem,
		getItemTotal: (item: OrderItem) => calculateItemPrice(item),
		resetCart: store.resetOrder,
		setCustomer: store.setCustomer,
		customer: workingOrder.customer,
		setLocationId: store.setLocationId,
		setOrderType: store.setOrderType,
		setTimeRequested: (t: number) =>
			store.setOrder({ ...workingOrder, time_requested: t }),
		getOrder: () => workingOrder,
		setPromoCode: store.setPromoCode,
		setTip: store.setTip,
		promoCode: workingOrder.promo_code,
		tip: CartStore((state) => state.selectedTip),
		resolveShortUrl: (slug: string) =>
			store.setCartFromURL(slug, apiKey),
	};
}
