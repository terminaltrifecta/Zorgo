import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { Order } from "../interfaces";
import { apiFetch } from "../utils/api";

export interface CustomerOrderState {
	orders: Record<number, Order>;
	isLoading: boolean;
	error: string | null;

	fetchOrder: (orderId: number, token: string) => Promise<Order | null>;
	/** Replaces whatever is stored for this order's id — never a partial merge, since a
	 *  caller only ever has this to offer after a mutation is what the backend now considers
	 *  the whole order to be. */
	applyOrder: (order: Order) => void;
	clear: () => void;
}

const CustomerOrderStore = create<CustomerOrderState>()(
	devtools(
		immer((set) => ({
			orders: {},
			isLoading: false,
			error: null,

			fetchOrder: async (orderId: number, token: string) => {
				set((state) => {
					state.isLoading = true;
					state.error = null;
				});

				try {
					const response = await apiFetch(
						`/catering/order/${orderId}?token=${encodeURIComponent(token)}`,
					);

					if (!response.ok) {
						const body = await response.json().catch(() => null);
						throw new Error(body?.error ?? `Server error: ${response.status}`);
					}

					const payload: { order: Order } = await response.json();

					set((state) => {
						state.orders[orderId] = payload.order;
						state.isLoading = false;
					});

					return payload.order;
				} catch (err: any) {
					const errorMessage = err?.message ?? "Failed to fetch order";

					set((state) => {
						state.error = errorMessage;
						state.isLoading = false;
					});

					return null;
				}
			},

			applyOrder: (order: Order) => {
				set((state) => {
					state.orders[order.order_id] = order;
				});
			},

			clear: () => {
				set((state) => {
					state.orders = {};
					state.error = null;
				});
			},
		})),
		{ name: "CustomerOrderStore" },
	),
);

export default CustomerOrderStore;
