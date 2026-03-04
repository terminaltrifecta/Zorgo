"use client";
import { CartStore } from "@zorgo/universal/store";

export function useCustomer() {
	const customer = CartStore((state) => state.workingOrder.customer);
	const store = CartStore.getState();

	return {
		customer,
		setCustomer: store.setCustomer,
		getCustomerByPhone: store.getCustomer,
		createCustomer: store.createCustomer,
	};
}
