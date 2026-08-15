import { create, type StoreApi, type UseBoundStore } from "zustand";
import { Order, OrderItem, Customer, Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import {
	calculateOrderSubtotal,
	calculatePromoDiscount,
	calculateCustomerServiceFee,
	calculateDeliveryFee,
	calculateTax,
	classifyPromotion,
	getBestPromoDiscount,
	resolveCartDiscount,
} from "../utils/priceUtils";
import {
	applyPromoToCartItems,
	distanceInMiles,
	type Coordinates,
} from "../utils/orderUtils";
import LocationStore from "./LocationStore";
import MenuStore from "./MenuStore";
import { getStorage, isWebBrowser } from "../utils/misc";
import { API_BASE_URL, ORDER_STORE_CONSTANTS } from "../constants";
import PromotionStore from "./PromotionStore";
import deepEqual from "fast-deep-equal";
import { useMemo } from "react";

const KNOWN_ORDER_TYPES: number[] = Object.values(
	ORDER_STORE_CONSTANTS.ORDER_TYPE,
);

function normalizeOrderType(typeId: number | null | undefined) {
	return typeId != null && KNOWN_ORDER_TYPES.includes(typeId)
		? typeId
		: ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN;
}

/** Blank/whitespace-only addresses are stored as undefined, never "". */
function normalizeAddress(address: string | undefined) {
	const trimmed = address?.trim();
	return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

// only for web so stripe doesnt tweak about
// missing items on first render
let persistWorkingOrder = false;
export function enableCartPersistence() {
	persistWorkingOrder = true;
}

interface CartState {
	workingOrder: Order;
	selectedTip?: number;
	selectedPromotion?: Promotion;
	status: "idle" | "editing";
	editingSourceOrder: Order | null;

	addItem: (item: OrderItem, promoOverride?: Promotion | null) => void;
	removeItem: (index: number) => void;
	updateItem: (
		item: OrderItem,
		index: number,
		promoOverride?: Promotion | null,
	) => void;

	setCustomer: (customer: Customer) => void;
	createCustomer: () => Promise<Customer | null>;

	setLocationId: (location_id: number) => void;
	setOrderType: (type_id: number) => void;
	setTableNumber: (n: number | undefined) => void;
	setTimeRequested: (t: string) => void;
	/** Blank/whitespace clears the address. Coords travel with it — never set separately. */
	setDeliveryAddress: (
		address: string | undefined,
		coords?: Coordinates | null,
	) => void;

	/** Pickup/delivery catering: sets type, location, scheduled `time_requested` (ISO string), and optional delivery line. */
	applyCateringPreflight: (input: {
		type_id: number;
		location_id: number;
		time_requested: string;
		delivery_address?: string;
		delivery_lat?: number | null;
		delivery_lng?: number | null;
	}) => void;

	/** Clears catering schedule so checkout requires a valid future time again (non-scheduled sentinel). */
	clearCateringSchedule: () => void;

	getOrderTotal: () => number;

	resetOrder: () => void;

	// for misc order updates
	setOrder: (order: Order) => void;
	startEdit: (order: Order) => void;
	cancelEdit: (resetWorkingOrder?: boolean) => void;
	finishEdit: () => void;
	hasMeaningfulEditChanges: () => boolean;

	// promo support (DEPRECATED)
	setPromoCode: (code: string | undefined) => void;

	setTip: (tip: number) => void;

	getAnonCustomer: () => Customer;
	/** Replaces the entire workingOrder. Consumer is responsible for merging any fields to preserve. */
	setCart: (order: Order) => void;

	// short URL cart hydration
	setCartFromURL: (slug: string, apiKey?: string) => Promise<boolean>;

	// to handle promotion modal logic (resets on per cart basis, so must be stored in cartstore)
	dismissedPromoIds?: number[];
	dismissPromo: (promoId: number) => void;
	checkBestPromo: () => void; // triggers a customizable action

	// handles the best promo change notification
	onBestPromoChange?: (promotion: Promotion) => void; // customizable action to trigger when the best promo changes
	setOnBestPromoChange: (callback: (promotion: Promotion) => void) => void;

	wipeItemPromos: () => void;
	applyOrderPromotion: (promo: Promotion) => void;
	removeOrderPromotion: () => void;

	// manual promotion override — disables auto-check for the remainder of the session
	promoOverrideActive: boolean;
	overrideOrderPromotion: (promo: Promotion | null) => void;
}

const useCartStore: UseBoundStore<StoreApi<CartState>> = create<CartState>()(
	persist(
		devtools(
			immer((set, get) => ({
				workingOrder: {
					time_placed: new Date(),
					time_requested: undefined,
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
					table_number: undefined,
				},
				status: "idle" as const,
				editingSourceOrder: null,
				promoOverrideActive: false,

				addItem: (item: OrderItem, promoOverride?: Promotion | null) => {
					let itemToAdd = item;

					if (promoOverride) {
						set((state) => {
							state.promoOverrideActive = true;
							state.selectedPromotion = undefined;
							state.workingOrder.promo_code = undefined;
						});

						const locationId = get().workingOrder.location_id;
						const discount = calculatePromoDiscount(
							promoOverride,
							{ items: [item], location_id: locationId, method_id: 3 } as any,
							new Date(),
						);
						itemToAdd = {
							...item,
							applied_promo_id: promoOverride.id,
							discount_amount: discount > 0 ? discount : undefined,
						};
					}

					set((state) => {
						state.workingOrder.items.push(itemToAdd);
						if (itemToAdd.is_catering) state.workingOrder.is_catering = true;
						if (state.status !== "editing") state.workingOrder.order_id = 0;
					});
					get().checkBestPromo();
				},

				setTip: (tip: number) =>
					set((state) => {
						state.selectedTip = tip;
					}),

				removeItem: (index: number) => {
					set((state) => {
						state.workingOrder.items.splice(index, 1);
						if (state.status !== "editing") state.workingOrder.order_id = 0;
					});
					get().checkBestPromo();
				},

				updateItem: (
					item: OrderItem,
					index: number,
					promoOverride?: Promotion | null,
				) => {
					let itemToSet = item;
					if (promoOverride !== undefined) {
						set((state) => {
							state.promoOverrideActive = true;
							if (promoOverride) {
								state.selectedPromotion = undefined;
								state.workingOrder.promo_code = undefined;
							}
						});
						if (promoOverride) {
							const locationId = get().workingOrder.location_id;
							const discount = calculatePromoDiscount(
								promoOverride,
								{ items: [item], location_id: locationId, method_id: 3 } as any,
								new Date(),
							);
							itemToSet = {
								...item,
								applied_promo_id: promoOverride.id,
								discount_amount: discount > 0 ? discount : undefined,
							};
						} else {
							itemToSet = {
								...item,
								applied_promo_id: undefined,
								discount_amount: undefined,
							};
						}
					}
					set((state) => {
						state.workingOrder.items[index] = itemToSet;
						if (state.status !== "editing") state.workingOrder.order_id = 0;
					});
					get().checkBestPromo();
				},

				setCustomer: (customer: Customer) =>
					set((state) => {
						state.workingOrder.customer = customer;
					}),

				getAnonCustomer: () => {
					const anon: Customer = {
						customer_id: 0,
						first_name: "Customer",
						last_name: "Customer",
						phone: "0",
					};
					return anon;
				},

				setCart: (order: Order) =>
					set((state) => {
						state.workingOrder = order;
					}),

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
				},

				// used to maintain this
				setLocationId: (location_id: number) =>
					set((state) => {
						state.workingOrder.location_id = location_id;
					}),

				// used to set the order type
				setOrderType: (type_id: number) =>
					set((state) => {
						const normalized = normalizeOrderType(type_id);
						if (normalized === state.workingOrder.type_id) return;
						state.workingOrder.type_id = normalized;

						if (normalized === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY) {
							// Tentative, so the client total matches what the server will
							// compute instead of jumping when the created order returns.
							// No miles yet — the address hasn't been entered at this point.
							state.workingOrder.delivery_fee = calculateDeliveryFee(
								MenuStore.getState().franchiseDeliveryConfig,
							);
						} else {
							// A stale address riding onto a dine-in/takeout order would be persisted.
							state.workingOrder.delivery_fee = 0;
							state.workingOrder.delivery_address = undefined;
							state.workingOrder.delivery_lat = null;
							state.workingOrder.delivery_lng = null;
						}
					}),
				setTableNumber: (n: number | undefined) =>
					set((state) => {
						state.workingOrder.table_number = n;
					}),

				setTimeRequested: (t: string) =>
					set((state) => {
						state.workingOrder.time_requested = t;
					}),

				setDeliveryAddress: (address, coords) =>
					set((state) => {
						const normalized = normalizeAddress(address);
						state.workingOrder.delivery_address = normalized;
						// Coords only mean anything alongside the address they resolved from.
						const resolved = normalized ? coords : undefined;
						state.workingOrder.delivery_lat = resolved?.lat ?? null;
						state.workingOrder.delivery_lng = resolved?.lng ?? null;

						if (
							state.workingOrder.type_id ===
							ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
						) {
							const origin = LocationStore.getState().selectedLocation;
							state.workingOrder.delivery_fee = calculateDeliveryFee(
								MenuStore.getState().franchiseDeliveryConfig,
								resolved && origin?.lat != null && origin?.lng != null
									? distanceInMiles({ lat: origin.lat, lng: origin.lng }, resolved)
									: null,
							);
						}
					}),

				applyCateringPreflight: (input) =>
					set((state) => {
						state.workingOrder.type_id = input.type_id;
						state.workingOrder.location_id = input.location_id;
						state.workingOrder.time_requested = input.time_requested;
						state.workingOrder.delivery_address =
							input.type_id === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
								? normalizeAddress(input.delivery_address)
								: undefined;
						state.workingOrder.delivery_lat = input.delivery_lat ?? null;
						state.workingOrder.delivery_lng = input.delivery_lng ?? null;
					}),

				clearCateringSchedule: () =>
					set((state) => {
						state.workingOrder.time_requested = undefined;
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
							order_id: 0,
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
							is_catering: false,
							time_requested: undefined,
							delivery_address: undefined,
							table_number: undefined,
						},
						selectedTip: undefined,
					})),
				// upon order completion, resets the order


				setOrder: (order: Order) =>
					set((state) => {
						state.workingOrder = {
							...order,
							type_id: normalizeOrderType(order.type_id),
						};
					}),

				startEdit: (order: Order) =>
					set((state) => {
						const normalizedOrder: Order = {
							...order,
							type_id: normalizeOrderType(order.type_id),
							charges: order.charges ?? [],
						};
						state.workingOrder = normalizedOrder;
						state.editingSourceOrder = normalizedOrder;
						state.status = "editing";
						state.selectedTip = undefined;
						const promoId = Number(order.promo_code);
						state.selectedPromotion = promoId
							? PromotionStore.getState().activePromotions.find((p) => p.id === promoId)
							: undefined;
						state.promoOverrideActive = !!state.selectedPromotion;
					}),

				cancelEdit: (resetWorkingOrder: boolean = true) =>
					set((state) => {
						state.status = "idle";
						state.editingSourceOrder = null;
						state.selectedTip = undefined;
						state.selectedPromotion = undefined;
						state.promoOverrideActive = false;
						if (resetWorkingOrder) {
							state.workingOrder = {
								...state.workingOrder,
								location_id:
									LocationStore.getState().selectedLocation?.location_id ?? 0,
								type_id: 1,
								customer: {
									first_name: "",
									last_name: "",
									phone: "",
									email: "",
									allow_marketing: false,
								},
								order_status: 1,
								order_id: 0,
								items: [],
								promo_code: undefined,
								charges: [],
								revision: undefined,
								updated_at: undefined,
								table_number: undefined,
							};
						}
					}),

				finishEdit: () =>
					set((state) => ({
						workingOrder: {
							...state.workingOrder,
							location_id:
								LocationStore.getState().selectedLocation?.location_id ?? 0,
							type_id: 1,
							customer: {
								first_name: "",
								last_name: "",
								phone: "",
								email: "",
								allow_marketing: false,
							},
							order_status: 1,
							order_id: 0,
							items: [],
							promo_code: undefined,
							charges: [],
							revision: undefined,
							updated_at: undefined,
							table_number: undefined
						},
						status: "idle",
						editingSourceOrder: null,
						selectedTip: undefined,
						selectedPromotion: undefined,
						promoOverrideActive: false,
					})),

				hasMeaningfulEditChanges: () => {
					const { status, editingSourceOrder, workingOrder } = get();
					if (status !== "editing" || !editingSourceOrder) return false;
					return !deepEqual(editingSourceOrder.items, workingOrder.items);
				},

				getOrderTotal: () => {
					return calculateOrderSubtotal({ order: get().workingOrder });
				},

				setCartFromURL: async (
					slug: string,
					apiKey?: string,
				): Promise<boolean> => {
					try {
						const headers: Record<string, string> = {
							"Content-Type": "application/json",
							...(apiKey ? { "X-Zorgo-Api-Key": apiKey } : {}),
						};

						const res = await fetch(`${API_BASE_URL}/s/${slug}`, { headers });
						if (!res.ok) return false;

						const { cart_data, promotion_id } = await res.json();
						if (!cart_data) return false;

						set((state) => {
							state.workingOrder = {
								...state.workingOrder,
								...cart_data,
								type_id: normalizeOrderType(cart_data.type_id),
								order_id: 0, // reset -- this will be a new order
								order_status: 1, // preparing
							};
							// Ignore order's time_requested from DB; use sensible default for link flow
							state.workingOrder.time_requested = undefined;

							if (!promotion_id) return;

							// cart_data generated by the updated personalization service already
							// embeds the promo (promo_code or applied_promo_id on items).
							// Only fall through for legacy short URLs that don't carry it.
							const alreadyHasPromo =
								cart_data?.promo_code ||
								cart_data?.items?.some((i: any) => i.applied_promo_id);

							if (alreadyHasPromo) return;

							const promo = PromotionStore.getState().activePromotions.find(
								(p) => p.id === promotion_id,
							);

							if (!promo) {
								// Promotions not yet loaded — fall back so the backend still applies it
								state.workingOrder.promo_code = String(promotion_id);
								return;
							}

							if (promo.promo_code) {
								state.workingOrder.promo_code = promo.promo_code;
								return;
							}

							state.workingOrder.items = applyPromoToCartItems(
								state.workingOrder.items,
								promo,
							);
						});
						get().checkBestPromo();
						return true;
					} catch (err) {
						console.error("[CartStore] setCartFromURL failed:", err);
						return false;
					}
				},

				dismissPromo: (promoId: number) => {
					// if a user is suggested a promotion change but DON'T accept it,
					// we should not show them the same promotion again.
					set((state) => {
						state.dismissedPromoIds = [
							...(state.dismissedPromoIds || []),
							promoId,
						];
					});
				},

				checkBestPromo: () => {
					if (get().promoOverrideActive) return;
					const { workingOrder } = get();
					if (!workingOrder.location_id || !workingOrder.method_id) return;

					const activePromotions = PromotionStore.getState().activePromotions;
					const now = new Date();

					const currentPromo = get().selectedPromotion;

					if (currentPromo && classifyPromotion(currentPromo) === "private") {
						return;
					}

					const currentDiscount = currentPromo
						? calculatePromoDiscount(currentPromo, workingOrder, now)
						: 0;

					// Auto-remove order promo that no longer qualifies; item promos will be restored by removeOrderPromotion
					if (currentPromo && currentDiscount === 0) {
						get().removeOrderPromotion();
						return;
					}

					const best = getBestPromoDiscount(
						workingOrder,
						activePromotions,
						now,
					);

					if (currentPromo) {
						// Already have an order promo — only notify when a strictly better order promo is available
						if (
							best.orderPromo &&
							best.orderPromo.id !== currentPromo.id &&
							best.discount > currentDiscount &&
							!get().dismissedPromoIds?.includes(best.orderPromo.id!)
						) {
							get().onBestPromoChange?.(best.orderPromo);
						}
						return;
					}

					// No order promo selected — silently apply item promos that now qualify
					if (best.itemDiscounts?.length) {
						set((state) => {
							for (const item of state.workingOrder.items) {
								item.display_price = undefined;
								item.applied_promo_id = undefined;
								item.discount_amount = undefined;
							}
							for (const d of best.itemDiscounts!) {
								const item = state.workingOrder.items[d.itemIndex];
								if (item) {
									item.applied_promo_id = d.promotionId;
									item.discount_amount = d.discount;
									item.display_price =
										item.price - Math.round(d.discount / item.quantity);
								}
							}
						});
					} else {
						get().wipeItemPromos();
					}

					if (best.discount === 0 || !best.orderPromo) return;

					// An order promo is the best option — compare against total item discounts
					const totalItemDiscount = get().workingOrder.items.reduce(
						(sum, item) => sum + (item.discount_amount ?? 0),
						0,
					);

					if (totalItemDiscount === 0) {
						// No item discounts present — silently auto-apply the order promo
						get().applyOrderPromotion(best.orderPromo);
					} else if (
						best.discount > totalItemDiscount &&
						!get().dismissedPromoIds?.includes(best.orderPromo.id!)
					) {
						// Order promo beats current item discounts — suggest switching via modal
						get().onBestPromoChange?.(best.orderPromo);
					}
				},

				setOnBestPromoChange: (callback: (promotion: Promotion) => void) => {
					// The function here can be reused for different platforms, but it should always be a function that interacts with
					// the modal store.
					set((state) => {
						state.onBestPromoChange = callback;
						return state;
					});
				},

				wipeItemPromos: () => {
					set((state) => {
						state.workingOrder.items = state.workingOrder.items.map((item) => ({
							...item,
							display_price: undefined,
							applied_promo_id: undefined,
							discount_amount: undefined,
						}));
					});
				},

				applyOrderPromotion: (promo: Promotion) => {
					set((state) => {
						state.selectedPromotion = promo;
						state.workingOrder.promo_code = String(promo.id);
					});
					get().wipeItemPromos();
				},

				removeOrderPromotion: () => {
					set((state) => {
						state.selectedPromotion = undefined;
						state.workingOrder.promo_code = undefined;
					});
					get().checkBestPromo();
				},

				overrideOrderPromotion: (promo: Promotion | null) => {
					set((state) => {
						state.promoOverrideActive = true;
					});
					if (promo) {
						get().applyOrderPromotion(promo);
					} else {
						set((state) => {
							state.selectedPromotion = undefined;
							state.workingOrder.promo_code = undefined;
						});
						get().wipeItemPromos();
					}
				},
			})),
		),
		{
			name: "cart",
			version: 1,
			storage: createJSONStorage(() => getStorage()),
			// web apps rehydrate explicitly after mount to avoid SSR hydration mismatches
			skipHydration: isWebBrowser,
			partialize: (state) => ({
				editingSourceOrder: state.editingSourceOrder,
				...(persistWorkingOrder && {
					workingOrder: state.workingOrder,
					selectedTip: state.selectedTip,
				}),
			}),
		},
	),
);

export default useCartStore;

export function setTip(number: number) {
	useCartStore.getState().setTip(number);
}



export function useCartTotals() {
	const workingOrder = useCartStore((s) => s.workingOrder);
	const selectedPromotion = useCartStore((s) => s.selectedPromotion);
	const selectedTip = useCartStore((s) => s.selectedTip ?? 0);

	return useMemo(() => {
		const subtotal = calculateOrderSubtotal({ order: workingOrder });
		const { discount } = resolveCartDiscount(workingOrder, selectedPromotion);
		const discountedSubtotal = subtotal - discount;
		const tax = calculateTax(discountedSubtotal);
		const serviceFee = calculateCustomerServiceFee(
			discountedSubtotal,
			workingOrder.method_id,
			workingOrder.is_catering ?? false,
		);
		const total = discountedSubtotal + tax + serviceFee + selectedTip;

		return { subtotal, discount, tax, serviceFee, total };
	}, [workingOrder, selectedPromotion, selectedTip]);
}