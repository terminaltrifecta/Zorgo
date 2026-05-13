import { create } from "zustand";
import { Order, OrderItem, Customer, Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import {
	calculateOrderTotal,
	calculatePromoDiscount,
	classifyPromotion,
	getBestPromoDiscount,
} from "../utils/priceUtils";
import { applyPromoToCartItems } from "../utils/orderUtils";
import LocationStore from "./LocationStore";
import { getStorage } from "../utils/misc";
import LogStore from "./LogStore";
import { API_BASE_URL } from "../constants";
import PromotionStore from "./PromotionStore";

export interface CartEditSession {
	sourceOrderId: number;
	originalSnapshot: Order;
	originalRevision: number;
	startedAt: string;
}

function normalizeOrderForEditComparison(order: Order | undefined | null) {
	if (!order) return null;
	return {
		customer: {
			first_name: order.customer?.first_name ?? "",
			last_name: order.customer?.last_name ?? "",
			phone: order.customer?.phone ?? "",
			email: order.customer?.email ?? "",
			allow_marketing: order.customer?.allow_marketing ?? false,
		},
		location_id: order.location_id ?? 0,
		type_id: order.type_id ?? 0,
		time_requested: order.time_requested ?? null,
		promo_code: order.promo_code ?? null,
		items: (order.items ?? []).map((item) => ({
			item_id: item.item_id,
			quantity: item.quantity,
			price: item.price,
			comments: item.comments ?? null,
			components: (item.components ?? [])
				.map((component) => ({
					id: component.id,
					quantity_servings: component.quantity_servings,
					is_base: component.is_base ?? false,
				}))
				.sort((a, b) => a.id - b.id),
			selections: (item.selections ?? [])
				.map((selection) => ({
					rule_id: selection.rule_id,
					group_name: selection.group_name ?? "",
					selections: (selection.selections ?? [])
						.map((entry) => ({
							type: entry.type,
							id: entry.id,
							quantity: entry.quantity,
							upcharge: entry.upcharge,
							name: entry.name,
						}))
						.sort((a, b) =>
							`${a.type}:${a.id}:${a.quantity}:${a.upcharge}:${a.name}`.localeCompare(
								`${b.type}:${b.id}:${b.quantity}:${b.upcharge}:${b.name}`,
							),
						),
				}))
				.sort((a, b) =>
					`${a.rule_id}:${a.group_name}`.localeCompare(
						`${b.rule_id}:${b.group_name}`,
					),
				),
		})),
	};
}

function normalizeOrderType(typeId: number | null | undefined) {
	return typeId === 2 ? 2 : 1;
}

interface CartState {
	workingOrder: Order;
	selectedTip?: number;
	selectedPromotion?: Promotion;
	editSession: CartEditSession | null;

	addItem: (item: OrderItem) => void;
	removeItem: (index: number) => void;
	updateItem: (item: OrderItem, index: number) => void;

	setCustomer: (customer: Customer) => void;
	getCustomer: (phone: string) => Promise<Customer | null>;
	createCustomer: () => Promise<Customer | null>;

	setLocationId: (location_id: number) => void;
	setOrderType: (type_id: number) => void;

	getOrderTotal: () => number;

	resetOrder: () => void;

	// for misc order updates
	setOrder: (order: Order) => void;
	startEditSession: (order: Order) => void;
	cancelEditSession: (resetWorkingOrder?: boolean) => void;
	finishEditSession: () => void;
	hasMeaningfulEditChanges: () => boolean;

	// promo support (DEPRECATED)
	setPromoCode: (code: string | undefined) => void;

	setTip: (tip: number) => void;

	getAnonCustomer: () => Customer;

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
}

const useCartStore = create<CartState>()(
	persist(
		devtools(
			immer((set, get) => ({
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
				editSession: null,

				addItem: (item: OrderItem) => {
					set((state) => {
						state.workingOrder.items.push(item);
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
					});
					get().checkBestPromo();
				},

				updateItem: (item: OrderItem, index: number) => {
					set((state) => {
						// set the item at the index to the provided item
						state.workingOrder.items[index] = item;
					});
					get().checkBestPromo();
				},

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
						LogStore.getState().error(
							"[Cart] Customer lookup failed: " + error.message,
						);
						return null;
					}

					return data as Customer;
				},

				getAnonCustomer: () => {
					const anon: Customer = {
						customer_id: 0,
						first_name: "Customer",
						last_name: "Customer",
						phone: "0",
					};
					return anon;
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
						state.workingOrder.type_id = normalizeOrderType(type_id);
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
								LocationStore.getState().selectedLocation?.location_id,
							type_id: 1,
							customer: {
								first_name: "",
								last_name: "",
								phone: "",
								email: "",
								allow_marketing: false,
							},
							items: [],
							promo_code: undefined,
						},
						editSession: null,
						selectedTip: undefined,
						selectedPromotion: undefined,
						dismissedPromoIds: [],
					})),

				setOrder: (order: Order) =>
					set((state) => {
						state.workingOrder = {
							...order,
							type_id: normalizeOrderType(order.type_id),
						};
					}),

				startEditSession: (order: Order) =>
					set((state) => {
						const normalizedOrder: Order = {
							...order,
							type_id: normalizeOrderType(order.type_id),
							charges: order.charges ?? [],
							revision: order.revision ?? 1,
						};
						state.workingOrder = normalizedOrder;
						state.editSession = {
							sourceOrderId: order.order_id,
							originalSnapshot: normalizedOrder,
							originalRevision: order.revision ?? 1,
							startedAt: new Date().toISOString(),
						};
						state.selectedTip = undefined;
					}),

				cancelEditSession: (resetWorkingOrder: boolean = true) =>
					set((state) => {
						state.editSession = null;
						state.selectedTip = undefined;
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
							};
						}
					}),

				finishEditSession: () =>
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
						},
						editSession: null,
						selectedTip: undefined,
					})),

				hasMeaningfulEditChanges: () => {
					const editSession = get().editSession;
					if (!editSession) return false;

					return (
						JSON.stringify(
							normalizeOrderForEditComparison(get().workingOrder),
						) !==
						JSON.stringify(
							normalizeOrderForEditComparison(editSession.originalSnapshot),
						)
					);
				},

				getOrderTotal: () => {
					return calculateOrderTotal(get().workingOrder);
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
							state.workingOrder.time_requested = 20;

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
									item.display_price = item.price - Math.round(d.discount / item.quantity);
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
			})),
		),
		{
			name: "cart",
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => ({
				workingOrder: state.workingOrder,
				editSession: state.editSession,
			}),
		},
	),
);

export default useCartStore;

export function setTip(number: number) {
	useCartStore.getState().setTip(number);
}
