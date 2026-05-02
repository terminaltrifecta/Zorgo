import { create } from "zustand";
import { Order, OrderItem, Customer, Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import {
	calculateOrderTotal,
	calculatePromoDiscount,
	getBestPromoDiscount,
} from "../utils/priceUtils";
import LocationStore from "./LocationStore";
import { getStorage } from "../utils/misc";
import LogStore from "./LogStore";
import { API_BASE_URL } from "../constants";
import PromotionStore from "./PromotionStore";
import MenuStore from "./MenuStore";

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
		server_id: order.server_id ?? null,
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
	setServerId: (serverId: number | null | undefined) => void;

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

				setServerId: (serverId: number | null | undefined) =>
					set((state) => {
						if (serverId === undefined || serverId === null) {
							state.workingOrder.server_id = undefined;
							return;
						}
						const n = Number(serverId);
						state.workingOrder.server_id =
							Number.isInteger(n) && n > 0 ? n : undefined;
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
							server_id: undefined,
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
								server_id: undefined,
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
							server_id: undefined,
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
								type_id: normalizeOrderType(cart_data.type_id),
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
					const currentDiscount = currentPromo
						? calculatePromoDiscount(currentPromo, workingOrder, now)
						: 0;

					// Auto-remove promo that no longer qualifies; re-check will auto-apply silently
					if (currentPromo && currentDiscount === 0) {
						get().removeOrderPromotion();
						return;
					}

					const bestPromo = getBestPromoDiscount(get().workingOrder, activePromotions, now);

					if (!bestPromo.promo?.id || bestPromo.discount === 0) return;

					if (!currentPromo) {
						// No promo yet — silently auto-apply the best one
						get().applyOrderPromotion(bestPromo.promo);
						return;
					}

					// Already have a promo — only show modal when a strictly better one is available
					if (
						bestPromo.promo.id !== currentPromo.id &&
						bestPromo.discount > currentDiscount &&
						!get().dismissedPromoIds?.includes(bestPromo.promo.id)
					) {
						get().onBestPromoChange?.(bestPromo.promo);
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

				applyOrderPromotion: (promo: Promotion) => {
					set((state) => {
						state.selectedPromotion = promo;
						state.workingOrder.promo_code = String(promo.id);

						// Strip Class A decorators so the UI reflects base prices + the new order discount
						state.workingOrder.items = state.workingOrder.items.map((item) => ({
							...item,
							applied_promo_id: undefined,
							discount_amount: undefined,
						}));
					});
				},

				removeOrderPromotion: () => {
					set((state) => {
						state.selectedPromotion = undefined;
						state.workingOrder.promo_code = undefined;

						const items = MenuStore.getState().items;
						const categories = MenuStore.getState().categories;

						state.workingOrder.items = state.workingOrder.items.map(
							(cartItem) => {
								// 1. Find the menu equivalent to get the active Class A promo ID
								const menuItem = items.find(
									(i) => i.base_item_id === cartItem.base_item_id,
								);
								const variant = menuItem?.variants.find(
									(v) => v.item_id === cartItem.item_id,
								);
								const menuCategory = categories.find(
									(c) => c.category_id === cartItem.category_id,
								);

								// Cascade down to find if a promo was attached to the variant, item, or category
								const restoredPromoId =
									variant?.active_promo_id ||
									menuItem?.active_promo_id ||
									menuCategory?.active_promo_id;

								if (!restoredPromoId) return cartItem;

								// 2. We have the ID! Now fetch the actual promo object from the store
								const promoObj =
									PromotionStore.getState().activePromotions.find(
										(p) => p.id === restoredPromoId,
									);

								if (!promoObj) return cartItem;

								// 3. Run the pure math against this EXACT cart item (preserving its upcharges and quantities)
								const mockOrder = {
									...state.workingOrder,
									items: [{ ...cartItem, quantity: 1 }],
								};
								const restoredDiscountAmount = calculatePromoDiscount(
									promoObj,
									mockOrder,
									new Date(),
								);

								return {
									...cartItem,
									applied_promo_id: restoredPromoId,
									discount_amount:
										restoredDiscountAmount > 0
											? restoredDiscountAmount * cartItem.quantity
											: undefined,
								};
							},
						);
					});

					// Re-verify we didn't just unlock a different order promo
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
