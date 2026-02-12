import { CartStore, LocationStore } from "@zorgo/universal/store";
import type { OrderItem, Order, Customer } from "@zorgo/universal/interfaces";
import { calculateItemPrice, calculateOrderTotal } from "../utils/priceUtils";

export function createCartService(config?: { apiKey?: string }) {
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
		},

		/**
		 * Resolves a shortened URL slug, hydrates the cart with the serialized
		 * order data, and validates the cart belongs to this franchise.
		 *
		 * Edge cases handled:
		 * - Expired / inactive links → backend returns non-ok, we return false
		 * - Cross-restaurant codes → location_id mismatch resets cart, returns false
		 * - Missing or empty cart data → returns false
		 */
		resolveShortUrl: async (slug: string): Promise<boolean> => {
			const success = await CartStore.getState().setCartFromURL(
				slug,
				config?.apiKey
			);

			if (!success) return false;

			// --- Cross-restaurant validation ---
			// Ensure the hydrated cart's location belongs to this franchise.
			const hydratedOrder = CartStore.getState().workingOrder;
			const { locations, franchiseId } = LocationStore.getState();

			if (hydratedOrder.location_id && franchiseId != null) {
				const belongsToFranchise = locations.some(
					(loc) =>
						loc.location_id === hydratedOrder.location_id &&
						loc.franchise_id === franchiseId
				);

				if (!belongsToFranchise) {
					console.warn(
						`[CartService] Short URL location_id ${hydratedOrder.location_id} does not belong to franchise ${franchiseId}. Resetting cart.`
					);
					CartStore.getState().resetOrder();
					return false;
				}
			}

			return true;
		},
	};
}
