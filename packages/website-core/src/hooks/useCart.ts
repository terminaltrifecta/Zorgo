"use client";
import { CartStore } from "@zorgo/universal/store";
import { createCartService } from "../services/cartService";
import { useZorgo } from "../components/ZorgoProvider";
import { useMemo } from "react";
import { calculateOrderTotal } from "../utils/priceUtils";

export function useCart() {
	const zorgo = useZorgo();
	const workingOrder = CartStore((state) => state.workingOrder);
	const cart = useMemo(() => createCartService(), []);

	const total = useMemo(() => calculateOrderTotal(workingOrder), [workingOrder]);
	const itemCount = useMemo(
		() => workingOrder.items.reduce((sum, item) => sum + item.quantity, 0),
		[workingOrder.items]
	);

	return {
		items: workingOrder.items,
		total,
		itemCount,
		isEmpty: workingOrder.items.length === 0,
		addItem: cart.addItem,
		removeItem: cart.removeItem,
		updateItem: cart.updateItem,
		getItemTotal: cart.getItemTotal,
		resetCart: cart.resetCart,
		setCustomer: cart.setCustomer,
		setLocationId: cart.setLocationId,
		setOrderType: cart.setOrderType,
		setTimeRequested: cart.setTimeRequested,
		getOrder: cart.getOrder,
		setPromoCode: cart.setPromoCode,
		setTip: cart.setTip,
		promoCode: workingOrder.promo_code,
		// resolveShortUrl needs the apiKey, so pull from the initialized Zorgo instance
		resolveShortUrl: zorgo.cart.resolveShortUrl,
	};
}
