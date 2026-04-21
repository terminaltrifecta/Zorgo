import { create } from "zustand";
import { Order, OrderItem, Customer, Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import { calculateOrderTotal } from "../utils/priceUtils";
import LocationStore from "./LocationStore";
import { getStorage } from "../utils/misc";
import LogStore from "./LogStore";
import { API_BASE_URL } from "../constants";
import { ORDER_TYPE_DELIVERY } from "../utils/cateringCartUtils";

interface CartState {
	workingOrder: Order;
	selectedTip?: number;
	selectedPromotion?: Promotion;
	/** Computed delivery fee in cents (base + surcharge). Updated client-side when delivery address is resolved. */
	deliveryFeeCents: number;

	addItem: (item: OrderItem) => void;
	removeItem: (index: number) => void;
	updateItem: (item: OrderItem, index: number) => void;

	setCustomer: (customer: Customer) => void;
	getCustomer: (phone: string) => Promise<Customer | null>;
	createCustomer: () => Promise<Customer | null>;

	setLocationId: (location_id: number) => void;
	setOrderType: (type_id: number) => void;

	/** Pickup/delivery catering: sets type, location, scheduled `time_requested` (unix sec), and optional delivery line. */
	applyCateringPreflight: (input: {
		type_id: number;
		location_id: number;
		time_requested: number;
		delivery_address?: string;
	}) => void;

	/** Clears catering schedule so checkout requires a valid future time again (non-scheduled sentinel). */
	clearCateringSchedule: () => void;

	getOrderTotal: () => number;

	resetOrder: () => void;

	// for misc order updates
	setOrder: (order: Order) => void;

	// promo support
	setPromoCode: (code: string | undefined) => void;

	setTip: (tip: number) => void;

	getAnonCustomer: () => Customer;

	/** Update the computed delivery fee (call from the UI when distance is resolved). */
	setDeliveryFee: (feeCents: number) => void;

	// short URL cart hydration
	setCartFromURL: (slug: string, apiKey?: string) => Promise<boolean>;
}

const useCartStore = create<CartState>()(
	persist(
		devtools(
			immer((set, get) => ({
			deliveryFeeCents: 0,

			workingOrder: {
				time_placed: new Date(),
				time_requested: 20,
					customer: {
						first_name: "",
						last_name: "",
						phone: "",
						email: "",
						allow_marketing: false,
					},
					location_id:
						LocationStore.getState().selectedLocation?.location_id || 0, // this should be overridden by the set values
					order_status: 1, // preparing (ignored + set by backend)
					method_id: 1, // kiosk
					order_id: 0, // set after create-order is called
					type_id: 1,
					items: [],
					promo_code: undefined,
					charges: [],
				},


				addItem: (item: OrderItem) =>
					set((state) => {
						state.workingOrder.items.push(item);
					}),

				setTip: (tip: number) =>
					set((state) => {
						state.selectedTip = tip;
					}),

				removeItem: (index: number) =>
					set((state) => {
						state.workingOrder.items.splice(index, 1);
					}),

				updateItem: (item: OrderItem, index: number) =>
					set((state) => {
						// set the item at the index to the provided item
						state.workingOrder.items[index] = item;
					}),

				setCustomer: (customer: Customer) =>
					set((state) => {
						state.workingOrder.customer = customer;
					}),

				// used to check if a customer exists
				getCustomer: async (phone: string) => {
					const { data, error } = await supabase
						.from("customers")
						.select("*")
						.eq("phone_number", phone)
						.limit(1)
						.single();
					if (error) {
						console.log("Error fetching customer:", error);
						LogStore.getState().error("[Cart] Customer lookup failed: " + error.message);
						return null;
					}

					return data as Customer;
				},

				getAnonCustomer: () => {
					const anon: Customer = {
						customer_id: 0,
						first_name: "Customer",
						last_name: "Customer",
						phone: "0"
					}
					return anon
				},

				// used to create a new customer
				createCustomer: async () => {
					const customer = get().workingOrder.customer;
					const { data, error } = await supabase
						.from("customers")
						.insert({
							first_name: customer.first_name,
							last_name: customer.last_name,
							email: customer.email,
							phone_number: parseInt(customer.phone),
						})
						.select("*")
						.single();
					if (error) {
						console.log("Error creating customer:", error);
						return null;
					} else {
						console.log("customer created", data);
						return data as Customer;
					}
					return data as Customer;
				},

				// used to maintain this
				setLocationId: (location_id: number) =>
					set((state) => {
						state.workingOrder.location_id = location_id;
					}),

				// used to set the order type
				setOrderType: (type_id: number) =>
					set((state) => {
						state.workingOrder.type_id = type_id;
					}),

				applyCateringPreflight: (input) =>
					set((state) => {
						state.workingOrder.type_id = input.type_id;
						state.workingOrder.location_id = input.location_id;
						state.workingOrder.time_requested = input.time_requested;
						if (input.type_id === ORDER_TYPE_DELIVERY) {
							const trimmed = input.delivery_address?.trim();
							state.workingOrder.delivery_address =
								trimmed && trimmed.length > 0 ? trimmed : undefined;
						} else {
							state.workingOrder.delivery_address = undefined;
						}
					}),

				clearCateringSchedule: () =>
					set((state) => {
						state.workingOrder.time_requested = 20;
					}),

				setDeliveryFee: (feeCents: number) =>
				set((state) => {
					state.deliveryFeeCents = feeCents;
				}),

				setPromoCode: (code: string | undefined) =>
				set((state) => {
					state.workingOrder.promo_code = code;
				}),

			// upon order completion, resets the order
			resetOrder: () =>
				set((state) => ({
					workingOrder: {
						...state.workingOrder,
						location_id:
							LocationStore.getState().selectedLocation?.location_id ?? 0,
						customer: {
							first_name: "",
							last_name: "",
							phone: "",
							email: "",
							allow_marketing: false,
						},
						items: [],
						promo_code: undefined,
						type_id: 1,
						time_requested: 20,
						delivery_address: undefined,
					},
					selectedTip: undefined,
					deliveryFeeCents: 0,
				})),

				setOrder: (order: Order) =>
					set((state) => {
						state.workingOrder = order;
					}),

				getOrderTotal: () => {
					return calculateOrderTotal(get().workingOrder);
				},

				setCartFromURL: async (slug: string, apiKey?: string): Promise<boolean> => {
					try {
						const headers: Record<string, string> = {
							"Content-Type": "application/json",
						};
						if (apiKey) {
							headers["X-Zorgo-Api-Key"] = apiKey;
						}

						const res = await fetch(`${API_BASE_URL}/s/${slug}`, { headers });
						if (!res.ok) return false;

						const { cart_data, promotion_id } = await res.json();
						if (!cart_data) return false;

						set((state) => {
							state.workingOrder = {
								...state.workingOrder,
								...cart_data,
								order_id: 0, // reset -- this will be a new order
								order_status: 1, // preparing
							};
							// Ignore order's time_requested from DB; use sensible default for link flow
							state.workingOrder.time_requested = 20;
							if (promotion_id) {
								state.workingOrder.promo_code = String(promotion_id);
							}
						});
						return true;
					} catch (err) {
						console.error("[CartStore] setCartFromURL failed:", err);
						return false;
					}
				},
			})),
		),
		{
			name: "cart",
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => ({ workingOrder: state.workingOrder }),
		},
	),
);

export default useCartStore;

export function setTip(number: number) {
	useCartStore.getState().setTip(number);
}
