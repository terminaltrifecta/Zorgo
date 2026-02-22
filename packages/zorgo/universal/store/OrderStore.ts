import { create } from "zustand";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage, devtools } from "zustand/middleware";
import {
	addHours,
	addMinutes,
	subHours,
	differenceInMinutes,
	isValid,
	parseISO,
} from "date-fns";
import { immer } from "zustand/middleware/immer";
import {
	OrderItem,
	Selection,
	Order,
	OrderComponent,
	RuleSelection,
	OrderMeta,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import { LocationStore } from ".";
import { API_BASE_URL } from "../constants";
import useCartStore from "./CartStore";
import { getAuthHeaders } from "../utils/misc";
import LogStore from "./LogStore";

interface OrderState {
	logLevel: number;

	orders: Order[];
	channel: RealtimeChannel | null;
	startDate: Date | null;
	endDate: Date | null;
	addOrders: (orders: Order[]) => void;
	updateOrder: (order: Order) => void;
	updateOrderStatus: (order_id: number, status: number) => void;
	clearOrders: () => void;
	setDateRange: (start: Date | null, end: Date | null) => void;
	start: (location_id: number) => Promise<void>;
	buildOrderObjects: (order_ids: number[]) => Promise<Order[]>;
	fetchOrders: (location_id: number) => Promise<void>;
	orderListener: (location_id: number) => void;
	cleanup: () => void;
	completeOrder: (order_id: number) => Promise<void>;
	createPosOrder: () => Promise<number>;
	location_id: number | null;
}

const DEFAULTS = { PREP_MINUTES: 20, PAST_HOURS: 24, FUTURE_HOURS: 72 };
const ORDER_STATUS = {
	PREPARING: 1,
	COMPLETED: 2,
	PAID: 6,
	PARTIALLY_PAID: 7,
};
const POS_METHOD_ID = 3;

const ORDER_SELECT = `
	order_id, customer_id, location_id, order_method, order_type_id,
	time_placed, time_requested, order_status,

	charges (
		*
	),

	customers
	 (customer_id, first_name, last_name, phone_number, email),

	order_items
	 (
		order_item_id, item_id, quantity, price_at_order, order_id, comments,
		items (
			item_id, name, price,
			base_items (
				base_item_id, category_id,
				categories (category_id, name, is_catering)
			)
		),
		order_item_selected_items (
			order_item_id, rule_id, item_id, quantity, upcharge_price,
			items (
				item_id, name, price,
				base_items (
					base_item_id, category_id,
					categories (category_id, name, is_catering)
				)
			),
			item_rules (rule_id, group_name)
		),
		order_item_selected_components (
			order_item_id, rule_id, component_id, quantity, upcharge_price,
			components (id, name), item_rules (rule_id, group_name)
		),
		order_item_components (
			order_item_id, component_id, quantity_servings, is_base,
			components (id, name)
		)
	)
`;

// convert various date formats to Date object or undefined
const toDate = (dateValue: any) => {
	if (!dateValue) return undefined;
	const parsedDate =
		dateValue instanceof Date
			? dateValue
			: typeof dateValue === "string"
				? parseISO(dateValue)
				: new Date(dateValue);
	return isValid(parsedDate) ? parsedDate : undefined;
};

// group rule selections by rule_id and group_name
const groupRuleSelections = (
	selectionRows: any[] = [],
	type: "component" | "item",
): RuleSelection[] => {
	const grouped: Record<string, RuleSelection> = {};
	selectionRows.forEach((selectionRow) => {
		const key = `${selectionRow.rule_id ?? 0}:${selectionRow.item_rules?.group_name ?? ""}`;
		if (!grouped[key]) {
			grouped[key] = {
				rule_id: selectionRow.rule_id ?? 0,
				group_name: selectionRow.item_rules?.group_name ?? "",
				selections: [],
			};
		}

		const selectionData =
			type === "component" ? selectionRow.components : selectionRow.items;
		if (Array.isArray(selectionData)) {
			grouped[key].selections.push(
				...selectionData.map((selection: any) => ({
					type,
					id: selection.id ?? selection.item_id,
					quantity: selection.quantity,
					name: selection.name,
					upcharge: selection.upcharge,
				})),
			);
		} else if (selectionData && typeof selectionData === "object") {
			grouped[key].selections.push({
				type,
				id:
					type === "component"
						? (selectionData.id ?? selectionRow.component_id)
						: (selectionData.item_id ??
							selectionRow.item_id ??
							selectionData.id),
				quantity: selectionRow.quantity ?? 1,
				name: selectionData.name ?? "",
				upcharge: selectionRow.upcharge_price ?? 0,
			} as Selection);
		}
	});
	return Object.values(grouped);
};

// transform SQL order item data to OrderItem object
const mapOrderItem = (orderItemRow: any): OrderItem => {
	const itemData = Array.isArray(orderItemRow.items)
		? orderItemRow.items[0]
		: orderItemRow.items;
	const baseItems = Array.isArray(itemData?.base_items)
		? itemData?.base_items[0]
		: itemData?.base_items;
	const categories = Array.isArray(baseItems?.categories)
		? baseItems?.categories[0]
		: baseItems?.categories;

	// components with quantity_servings of 0 are "removed" components
	const removedComponents = (orderItemRow.order_item_components || [])
		.filter((component: any) => component.quantity_servings === 0)
		.map(
			(component: any) =>
				({
					id: component.component_id,
					quantity_servings: 0,
					is_base: component.is_base,
					name: "No " + (component.components?.name ?? component.name ?? ""),
				}) as OrderComponent,
		);

	return {
		order_item_id: orderItemRow.order_item_id,
		item_id: orderItemRow.item_id,
		name: itemData?.name || "",
		price: orderItemRow.price_at_order || itemData?.price,
		quantity: orderItemRow.quantity,
		comments: orderItemRow.comments,
		category_id: categories?.category_id,
		category_name: categories?.name,
		is_catering: categories?.is_catering ?? false,
		components: removedComponents,
		selections: [
			...groupRuleSelections(
				orderItemRow.order_item_selected_components,
				"component",
			),
			...groupRuleSelections(orderItemRow.order_item_selected_items, "item"),
		],
	} as OrderItem;
};

// transform SQL order data to Order object
const mapOrderRow = (orderRow: any): Order => {
	const customer = Array.isArray(orderRow.customers)
		? orderRow.customers[0]
		: orderRow.customers;
	const placedAt = toDate(orderRow.time_placed);
	const items = (orderRow.order_items || []).map(mapOrderItem);

	// calculate ready time and requested minutes from time_requested
	const timeRequested = orderRow.time_requested;
	let readyAt: Date | undefined;
	let requestedMinutes: number | null = null;

	if (placedAt) {
		if (typeof timeRequested === "number") {
			readyAt = addMinutes(placedAt, timeRequested);
			requestedMinutes = timeRequested;
		} else {
			const requestedAsDate = toDate(timeRequested);
			if (requestedAsDate) {
				const minutes = Math.max(
					differenceInMinutes(requestedAsDate, placedAt),
					0,
				);
				readyAt = requestedAsDate;
				requestedMinutes = minutes;
			} else {
				readyAt = addMinutes(placedAt, DEFAULTS.PREP_MINUTES);
				requestedMinutes = null;
			}
		}
	} else {
		readyAt = toDate(timeRequested);
		requestedMinutes = null;
	}

	// build order metadata
	const hasCateringItem = items.some(
		(orderItem) => orderItem.is_catering === true,
	);
	const methodId = orderRow.order_method;
	const isThirdParty = methodId >= 5 && methodId <= 10;
	const isScheduled =
		!!readyAt && readyAt.getTime() > new Date().getTime() + 60_000;

	const tags: string[] = [];
	if (isScheduled) tags.push("scheduled");
	if (hasCateringItem) tags.push("catering");
	if (isThirdParty) tags.push("third_party");

	const meta: OrderMeta = {
		ready_at: readyAt,
		requested_minutes: requestedMinutes,
		is_scheduled: isScheduled,
		is_catering: hasCateringItem,
		is_third_party: isThirdParty,
		source: `Method ${methodId ?? "-"}`,
		tags,
	};

	return {
		order_id: orderRow.order_id,
		customer: {
			customer_id: customer?.customer_id,
			first_name: customer?.first_name || "",
			last_name: customer?.last_name || "",
			phone: customer?.phone_number?.toString() || "",
			email: customer?.email,
		},
		location_id: orderRow.location_id,
		method_id: orderRow.order_method,
		type_id: orderRow.order_type_id,
		time_placed: placedAt ?? new Date(),
		time_requested:
			typeof orderRow.time_requested === "number"
				? orderRow.time_requested
				: (meta.requested_minutes ?? undefined),
		order_status: orderRow.order_status ?? 0,
		items,
		promo_code: orderRow.promo_code,
		charges: orderRow.charges || [],
		meta,
	};
};

const getReadyTimestamp = (order: Order): number => {
	const readyDate =
		toDate(order.meta?.ready_at) ??
		(order.time_requested
			? addMinutes(
				toDate(order.time_placed) ?? new Date(),
				order.time_requested,
			)
			: undefined);
	if (readyDate) return readyDate.getTime();
	const placed = toDate(order.time_placed);
	return placed ? addMinutes(placed, DEFAULTS.PREP_MINUTES).getTime() : 0;
};

// sort orders: preparing first, then by scheduled status, then by ready time, then by order_id
const sortOrders = (orders: Order[]): Order[] =>
	[...orders].sort((a, b) => {
		if (a.order_status !== b.order_status)
			return (a.order_status === 1 ? 0 : 1) - (b.order_status === 1 ? 0 : 1);
		const schedA = a.meta?.is_scheduled ? 0 : 1,
			schedB = b.meta?.is_scheduled ? 0 : 1;
		if (schedA !== schedB) return schedA - schedB;
		const readyDiff = getReadyTimestamp(a) - getReadyTimestamp(b);
		return readyDiff !== 0 ? readyDiff : b.order_id - a.order_id;
	});

// fetch orders within a time range
const fetchOrdersForRange = async (
	location_id: number,
	startIso: string,
	endIso: string,
) => {
	const { data: orderRows, error } = await supabase
		.from("orders")
		.select(ORDER_SELECT)
		.eq("location_id", location_id)
		.or(
			`and(time_placed.gte.${startIso},time_placed.lte.${endIso}),and(time_requested.gte.${startIso},time_requested.lte.${endIso})`,
		)
		.order("time_placed", { ascending: false });
	if (error) throw error;
	// filter to only show POS orders, completed orders, or paid orders
	const visibleOrders = (orderRows || []).filter((orderRow: any) => {
		if (!orderRow.order_method || !orderRow.order_status) return false;
		return (
			orderRow.order_method === POS_METHOD_ID ||
			orderRow.order_status === ORDER_STATUS.COMPLETED ||
			orderRow.order_status === ORDER_STATUS.PAID
		);
	});
	return visibleOrders.map(mapOrderRow);
};

const fetchOrdersByIds = async (order_ids: number[]) => {
	if (!order_ids.length) return [];
	const { data: orderRows, error } = await supabase
		.from("orders")
		.select(ORDER_SELECT)
		.in("order_id", order_ids);
	if (error) throw error;
	return (orderRows || []).map(mapOrderRow);
};

// Store
const useOrderStore = create<OrderState>()(
	immer(
		devtools(
			persist(
				(set, get) => ({
					logLevel: 1, // 1 for information, 2 for warnings, 3 for errors

					location_id: null,
					channel: null,
					startDate: null,
					endDate: null,
					orders: [],
					addOrders: (orders: Order[]) =>
						set((state) => {
							console.log("[OrderStore.addOrders] incoming:", orders.map(o => o.order_id));
							console.log("[OrderStore.addOrders] existing:", state.orders.map(o => o.order_id));
							const existingIds = new Set(state.orders.map((o) => o.order_id));
							state.orders = sortOrders([
								...state.orders,
								...orders.filter((o) => !existingIds.has(o.order_id)),
							]);
						}),

					updateOrder: (order: Order) =>
						set((state) => {
							state.orders = sortOrders(
								state.orders.map((o) =>
									o.order_id === order.order_id ? order : o,
								),
							);
						}),

					updateOrderStatus: (order_id: number, status: number) =>
						set((state) => {
							state.orders = sortOrders(
								state.orders.map((o) =>
									o.order_id === order_id ? { ...o, order_status: status } : o,
								),
							);
						}),

					clearOrders: () => set({ orders: [] }),

					// in start()
					start: async (locationId: number) => {
						set({ location_id: locationId }); // store it
						if (!locationId) return;

						set({ location_id: locationId } as any);
						get().clearOrders();
						await get().fetchOrders(locationId);
						get().orderListener(locationId);
					},

					buildOrderObjects: async (order_ids: number[]) => {
						try {
							return await fetchOrdersByIds(order_ids);
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error(error, "error getting orders");
							}
							throw error;
						}
					},

					fetchOrders: async (location_id: number) => {
						const { startDate, endDate } = get();
						const { startIso, endIso } =
							startDate && endDate
								? { startIso: startDate.toISOString(), endIso: endDate.toISOString() }
								: {
									startIso: subHours(new Date(), DEFAULTS.PAST_HOURS).toISOString(),
									endIso: addHours(new Date(), DEFAULTS.FUTURE_HOURS).toISOString(),
								};
						try {

							const orders = await fetchOrdersForRange(location_id, startIso, endIso);

							set((state) => {
								const fetchedIds = new Set(orders.map((o: any) => o.order_id));
								const localOnly = state.orders.filter((o) => !fetchedIds.has(o.order_id));
								return { orders: sortOrders([...orders, ...localOnly]) };
							});

							get().logLevel <= 1 &&
								console.log("orders", JSON.stringify(orders, null, 2));
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error(error, "error fetching orders");
							}
							if (error instanceof Error) LogStore.getState().reportError(error);
							set({ orders: [] });
						}
					},

					orderListener: (location_id: number) => {
						console.log("[OrderStore] creating listener for location", location_id, "existing channel:", !!get().channel);
						const prevChannel = get().channel;
						if (prevChannel) {
							try {
								set({ channel: null });
								prevChannel.unsubscribe();
							} catch (error) {
								if (get().logLevel <= 2) {
									console.warn(error, "error unsubscribing");
								}
							}
						}

						const channel = supabase.channel(`orders-changes-${location_id}`).on(
							"postgres_changes",
							{
								event: "*",
								schema: "public",
								table: "orders",
								filter: `location_id=eq.${location_id}`,
							},
							async (payload) => {
								await new Promise((resolve) => setTimeout(resolve, 5000));
								const orderRow = (payload as any).new as
									| {
										order_id?: number;
										order_method?: number;
										order_status?: number;
									}
									| undefined;
								if (!orderRow?.order_id) return;

								// only process POS orders or paid orders
								if (!orderRow.order_method || !orderRow.order_status) return;
								if (
									orderRow.order_method !== POS_METHOD_ID &&
									orderRow.order_status !== ORDER_STATUS.PAID
								)
									return;

								const [newOrder] = await get().buildOrderObjects([orderRow.order_id]);
								if (!newOrder) return;

								const exists = get().orders.some((o) => o.order_id === newOrder.order_id);
								if (exists) {
									get().updateOrder(newOrder);
								} else {
									// apply same visibility filter as fetchOrdersForRange
									if (
										orderRow.order_method !== POS_METHOD_ID &&
										orderRow.order_status !== ORDER_STATUS.PAID &&
										orderRow.order_status !== ORDER_STATUS.COMPLETED
									) return;

									set((state) => {
										state.orders = sortOrders([...state.orders, newOrder]);
									});
								}

								try {
									const [newOrder] = await get().buildOrderObjects([orderRow.order_id]);
									if (newOrder) {
										const exists = get().orders.some(o => o.order_id === newOrder.order_id);
										if (exists) {
											get().updateOrder(newOrder); // refresh existing
										} else {
											set((state) => {
												state.orders = sortOrders([...state.orders, newOrder]);
											});
										}
									}
								} catch (error) {
									if (get().logLevel <= 3) {
										console.error(
											error,
											`error processing new order #${orderRow.order_id}`,
										);
									}
								}
							},
						);
						channel.subscribe((status) => {
							const state = get();

							if (state.channel !== channel) return;

							if (status === "SUBSCRIBED") {
								if (get().logLevel <= 1) {
									console.log(
										`[OrderStore] Subscribed to orders for location ${location_id}`,
									);
								}
								return;
							}
							if (get().logLevel <= 2) {
								console.warn(
									`[OrderStore] Subscription status: ${status}. Reconnecting in 5s...`,
								);
							}
							setTimeout(() => {
								get().orderListener(location_id);
							}, 5000);
						});
						set({ channel });
					},

					cleanup: () => {
						const channel = get().channel;
						if (channel) {
							channel.unsubscribe();
							set({ channel: null });
						}
					},

					completeOrder: async (order_id: number) => {
						set((state) => {
							state.orders = sortOrders(
								state.orders.map((o) =>
									o.order_id === order_id ? { ...o, order_status: 2 } : o,
								),
							);
						});
						try {
							await supabase
								.from("orders")
								.update({ order_status: 2 })
								.eq("order_id", order_id);
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error(error, "error completing order");
							}
							if (error instanceof Error) LogStore.getState().reportError(error);
						}
					},

					createPosOrder: async () => {
						try {
							const cartOrder = useCartStore.getState().workingOrder;
							const locationId =
								LocationStore.getState().selectedLocation?.location_id;

							if (!locationId) {
								throw new Error("No location selected");
							}

							if (get().logLevel <= 1) {
								console.log("Creating POS order");
								console.log(`${API_BASE_URL}/create-order`);
							}

							const headers = await getAuthHeaders();
							const response = await fetch(`${API_BASE_URL}/create-order`, {
								method: "POST",
								headers,
								body: JSON.stringify({
									order: {
										...cartOrder,
										method_id: POS_METHOD_ID, // POS = 3
										location_id: locationId,
									},
								}),
							});

							if (!response.ok) {
								const err = await response.json();
								throw new Error(err.error || `Server error: ${response.status}`);
							}

							const data = await response.json();
							const orderId = data.orderId;

							if (get().logLevel <= 1) {
								console.log("POS Order created with ID:", orderId);
							}

							// Optimistic update: build order object and add to store immediately
							const now = new Date();
							const newOrder: Order = {
								order_id: orderId,
								customer: cartOrder.customer,
								location_id: locationId,
								method_id: POS_METHOD_ID,
								type_id: cartOrder.type_id,
								time_placed: now,
								time_requested: cartOrder.time_requested,
								order_status: ORDER_STATUS.PREPARING,
								items: cartOrder.items,
								promo_code: cartOrder.promo_code,
								charges: [],
								meta: {
									ready_at: addMinutes(now, cartOrder.time_requested || DEFAULTS.PREP_MINUTES),
									requested_minutes: cartOrder.time_requested || DEFAULTS.PREP_MINUTES,
									is_scheduled: false,
									is_catering: false,
									is_third_party: false,
									source: `Method ${POS_METHOD_ID}`,
									tags: [],
								},
							};

							get().addOrders([newOrder]);

							return orderId;
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error("Error creating POS order:", error);
							}
							if (error instanceof Error) LogStore.getState().reportError(error);
							throw error;
						}
					},

					setDateRange: (start: Date | null, end: Date | null) => {
						set({ startDate: start, endDate: end });
						const locationId =
							LocationStore.getState().selectedLocation?.location_id;
						if (locationId != null) get().fetchOrders(locationId);
					},
				}),
				{
					name: "orders",
					onRehydrateStorage: () => (state, error) => {
						if (error || !state) return;
						const orders = (state as any).orders;
						// If we rehydrated old/bad data (missing `items`), clear it so UI won't crash.
						if (
							Array.isArray(orders) &&
							orders.some((o) => !Array.isArray((o as any)?.items))
						) {
							try {
								(state as any).clearOrders?.();
							} catch (e) {
								// no-op: fallback to letting `start()` overwrite state later
							}
						}
					},
					storage: createJSONStorage(() => {
						const global = globalThis as any;
						return typeof global.window?.localStorage !== "undefined"
							? global.window.localStorage
							: require("@react-native-async-storage/async-storage").default;
					}),
					partialize: (state) => ({ orders: state.orders }),
				},
			), {
			name: "OrderStore"
		}
		),
	),
);

export const useGetOrders = () =>
	useOrderStore((state) => {
		const { orders, startDate, endDate } = state;
		if (!startDate || !endDate) return orders;
		return orders.filter((order) => {
			const d = toDate(order.meta?.ready_at) || toDate(order.time_placed);
			return d && d >= startDate && d <= endDate;
		});
	});

// -----------------------------------------------------------------
// Selectors / hooks
// -----------------------------------------------------------------
export const useAddOrders = (orders: Order[]) =>
	useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) =>
	useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();
export const useCompleteOrder = (order_id: number) =>
	useOrderStore.getState().completeOrder(order_id);

export default useOrderStore;
