import { CartStore } from "@zorgo/universal/store";
import type { OrderItem, Order, Customer } from "@zorgo/universal/interfaces";
import { calculateItemPrice, calculateOrderTotal } from "../utils/priceUtils";

export function createCartService() {
	return {
		addItem: (item: OrderItem) => {
			CartStore.getState().addItem(item);
		},

		setTip: (tip: number) => {
			CartStore.getState().setTip(tip);
		},

		removeItem: (index: number) => {
			const store = CartStore.getState();
			if (index < 0 || index >= store.workingOrder.items.length) {
				throw new Error(`Invalid item index: ${index}`);
			}
			store.removeItem(index);
		},

		updateItem: (item: OrderItem, index: number) => {
			const store = CartStore.getState();
			if (index < 0 || index >= store.workingOrder.items.length) {
				throw new Error(`Invalid item index: ${index}`);
			}
			store.updateItem(item, index);
		},

		getOrder: (): Order => {
			return CartStore.getState().workingOrder;
		},

		getTotal: (): number => {
			return calculateOrderTotal(CartStore.getState().workingOrder);
		},

		getItemTotal: (item: OrderItem): number => {
			return calculateItemPrice(item);
		},

		setCustomer: (customer: Customer) => {
			CartStore.getState().setCustomer(customer);
		},

		getCustomerByPhone: async (phone: string): Promise<Customer | null> => {
			return await CartStore.getState().getCustomer(phone);
		},

		createCustomer: async (): Promise<Customer | null> => {
			return await CartStore.getState().createCustomer();
		},

		setLocationId: (locationId: number) => {
			CartStore.getState().setLocationId(locationId);
		},

		setOrderType: (typeId: number) => {
			CartStore.getState().setOrderType(typeId);
		},

		setTimeRequested: (timeRequested: number) => {
			const store = CartStore.getState();
			store.setOrder({
				...store.workingOrder,
				time_requested: timeRequested,
			});
		},

		resetCart: () => {
			CartStore.getState().resetOrder();
		},

		isEmpty: (): boolean => {
			return CartStore.getState().workingOrder.items.length === 0;
		},

		getItemCount: (): number => {
			return CartStore.getState().workingOrder.items.reduce(
				(total, item) => total + item.quantity,
				0
			);
		},

        setPromoCode: (code: string | undefined) => {
            CartStore.getState().setPromoCode(code);
        }
	};
}
