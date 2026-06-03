import { create } from "zustand";
import { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { persist, createJSONStorage, devtools } from "zustand/middleware";
import {
	addMinutes,
	differenceInMinutes,
	endOfDay,
	isValid,
	parseISO,
	startOfDay,
} from "date-fns";
import { immer } from "zustand/middleware/immer";
import {
	OrderItem,
	Selection,
	Order,
	OrderComponent,
	RuleSelection,
	OrderMeta,
	Charge,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import { LocationStore } from ".";
import { API_BASE_URL } from "../constants";
import useCartStore from "./CartStore";
import useTableStore from "./TableStore";
import LogStore from "./LogStore";
import { buildUniversalSignal } from "../deviceHealth";
import { ORDER_STORE_CONSTANTS } from "../constants";
import { trackPosTelemetry } from "../utils/trackPosTelemetry";

/** Monotonic counter so overlapping `start()` calls (e.g. rapid location changes) cannot apply stale fetches or listeners. */
let orderStoreStartGeneration = 0;

const modificationTimers: Record<number, ReturnType<typeof setTimeout>> = {};

const selectionFingerprint = (item: OrderItem): string =>
	(item.selections ?? [])
		.flatMap((rule) =>
			(rule.selections ?? []).map(
				(sel) => `${rule.rule_id}:${sel.type}:${sel.id}:${sel.quantity}`,
			),
		)
		.sort()
		.join(",");

const itemsFingerprint = (items: OrderItem[]): string =>
	(items ?? [])
		.map(
			(i) =>
				`${i.order_item_id ?? "new"}:${i.status ?? ""}:${i.quantity}:${i.comments ?? ""}:${selectionFingerprint(i)}`,
		)
		.sort()
		.join("|");

const isKitchenOrderModified = (existing: Order, incoming: Order): boolean =>
	(incoming.revision ?? 1) > (existing.revision ?? 1)
	|| itemsFingerprint(incoming.items) !== itemsFingerprint(existing.items);

const getNewItemIds = (existing: Order, incoming: Order): number[] => {
	const seen = new Set(
		(existing.items ?? [])
			.map((i) => i.order_item_id)
			.filter((id): id is number => id != null),
	);
	return (incoming.items ?? [])
		.filter(
			(i) =>
				i.status !== "removed" &&
				i.order_item_id != null &&
				!seen.has(i.order_item_id),
		)
		.map((i) => i.order_item_id!);
};

/** Which surface the store is serving — controls visibility filter. */
export type OrderStoreMode = "pos" | "kitchen";

export type OrderModificationHighlight = { at: number; newItemIds: number[] };

/** What stays in the store for a given mode. POS keeps its own orders + paid/done from any channel; kitchen keeps anything fired & not yet kitchen-done. */
const keepForMode = (mode: OrderStoreMode, o: Order): boolean => {
	const S = ORDER_STORE_CONSTANTS.ORDER_STATUS;
	if (mode === "kitchen") {
		return o.order_status === S.PREPARING
			|| o.order_status === S.PAID
			|| o.order_status === S.PARTIALLY_PAID;
	}
	return o.method_id === ORDER_STORE_CONSTANTS.POS_METHOD_ID
		|| o.order_status === S.PAID
		|| o.order_status === S.COMPLETED
		|| o.order_status === S.KITCHEN_DONE;
};

async function authHeaders(client: SupabaseClient): Promise<Record<string, string>> {
	const { data: { session } } = await client.auth.getSession();
	if (!session) throw new Error("No auth session");
	return { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` };
}

// interface for the store
interface OrderState {
	logLevel: number;
	supabaseClient: SupabaseClient;
	setSupabaseClient: (client: SupabaseClient) => void;

	orders: Order[];
	channel: RealtimeChannel | null;
	/**
	 * Always-on 60s cadence: HTTP refetch plus recycling the postgres_changes
	 * channel so silent realtime drops recover quickly. Started in `start()`,
	 * cleared in `cleanup()`.
	 */
	pollInterval: ReturnType<typeof setInterval> | null;
	/** @deprecated kept for compatibility — not used internally any more */
	safetyRefetchTimer: ReturnType<typeof setTimeout> | null;
	reconnectTimer: ReturnType<typeof setTimeout> | null;
	startDate: Date | null;
	endDate: Date | null;
	/** Which surface this store instance is serving; default "pos". */
	mode: OrderStoreMode;
	/** KDS: transient highlight after POS edit; expires ~8s. */
	orderModifications: Record<number, OrderModificationHighlight>;
	addOrders: (orders: Order[]) => void;
	/** KDS bump — sets KITCHEN_DONE and removes the card from the board. */
	kitchenComplete: (order_id: number) => Promise<void>;
	updateOrder: (order: Order) => void;
	updateOrderStatus: (order_id: number, status: number) => void;
	clearOrders: () => void;
	setDateRange: (start: Date, end: Date) => void;
	start: (location_id: number, mode?: OrderStoreMode) => Promise<void>;
	buildOrderObjects: (order_ids: number[]) => Promise<Order[]>;
	fetchOrders: (location_id: number) => Promise<void>;
	orderListener: (location_id: number) => void;
	cleanup: () => void;
	completeOrder: (order_id: number) => Promise<void>;
	createPosOrder: (orderOverride?: Order) => Promise<number>;
	commitPosOrderModification: (orderOverride?: Order) => Promise<{ order: Order; diff: Order }>;
	refundOrder: (orderId: number, amount?: number) => Promise<{ message: string; refundedAmount?: number }>;
	voidOrder: (orderId: number) => Promise<void>;
	location_id: number | null;

	/** Last status from `channel.subscribe((status) => …)` (e.g. SUBSCRIBED, CHANNEL_ERROR). */
	orderListenerSubscribeStatus: string | null;
	/** `Date.now()` when `orderListenerSubscribeStatus` last changed. */
	orderListenerSubscribeStatusAt: number | null;
}



// convert various date formats to Date object or undefined
const toDate = (dateValue: any) => {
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
		status: orderItemRow.status ?? undefined,
		name: itemData?.name || "",
		price: orderItemRow.price_at_order || itemData?.price,
		quantity: orderItemRow.quantity,
		base_item_id: baseItems?.base_item_id,
		comments: orderItemRow.comments,
		category_id: categories?.category_id,
		category_name: categories?.name,
		is_catering: categories?.is_catering ?? false,
		applied_promo_id: orderItemRow.applied_promo_id ?? undefined,
		discount_amount: orderItemRow.discount_amount ?? 0,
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
	const customer = orderRow.customers
	const placedAt = orderRow.time_placed
	const items = (orderRow.order_items || []).map(mapOrderItem);
	const charges = (orderRow.charges || []).map((charge: any) => ({ ...charge }));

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
		time_requested: orderRow.time_requested,
		order_status: orderRow.order_status ?? 0,
		subtotal: orderRow.subtotal ?? undefined,
		total: orderRow.total ?? undefined,
		tax: orderRow.tax ?? undefined,
		service_fee: orderRow.service_fee ?? undefined,
		discount: orderRow.discount ?? undefined,
		items,
		promo_code: orderRow.promo_code,
		charges,
		revision: orderRow.revision ?? 1,
		updated_at: orderRow.updated_at ?? undefined,
		table_number: orderRow.table_number ?? undefined,
	};
};

/**
 * Sets all occuppied tables to be in use and all available tables to be available as the statuses change.
 * @param orders 
 */
function syncTableAvailability(orders: Order[]) {
	const inUse = new Set(
		orders
			.filter(
				(o) =>
					o.table_number != null &&
					o.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED &&
					o.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED,
			)
			.map((o) => o.table_number!),
	);
	const { tables, updateTable } = useTableStore.getState();
	tables.forEach((t, i) => updateTable(i, { available: !inUse.has(t.table_number) }));
}


// sort orders: preparing first, then by scheduled status, then by ready time, then by order_id

// fetch orders within a time range
const fetchOrdersForRange = async (
	client: SupabaseClient,
	location_id: number,
	startIso: string,
	endIso: string,
) => {
	const { data: orderRows, error } = await client
		.from("orders")
		.select(ORDER_STORE_CONSTANTS.ORDER_SELECT)
		.eq("location_id", location_id)
		.or(
			`and(time_placed.gte.${startIso},time_placed.lte.${endIso}),and(time_requested.gte.${startIso},time_requested.lte.${endIso})`,
		)
		.order("time_placed", { ascending: false });
	if (error) throw error;

	return orderRows.map(mapOrderRow);
};

const fetchOrdersByIds = async (client: SupabaseClient, order_ids: number[]) => {
	if (!order_ids.length) return [];
	const { data: orderRows, error } = await client
		.from("orders")
		.select(ORDER_STORE_CONSTANTS.ORDER_SELECT)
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
					logLevel: 2, // 1 for information, 2 for warnings, 3 for errors
					supabaseClient: supabase,
					setSupabaseClient: (client) => set({ supabaseClient: client }),

				location_id: null,
				channel: null,
				pollInterval: null,
				safetyRefetchTimer: null,
				reconnectTimer: null,
					startDate: null,
					endDate: null,
					orders: [],
					mode: "pos",
					orderModifications: {},
					orderListenerSubscribeStatus: null,
					orderListenerSubscribeStatusAt: null,

					addOrders: (orders: Order[]) => {
						set((state) => {
							const previousOrders = state.orders.map((o) => ({
								...o,
								items: o.items.map((item) => ({ ...item })),
							}));
							const filteredOrders = orders.filter((o) =>
								keepForMode(state.mode, o),
							);
							const touchedIds = new Set(orders.map((o) => o.order_id));
							const nextOrderIds = new Set([
								...state.orders
									.filter((o) => !touchedIds.has(o.order_id))
									.map((o) => o.order_id),
								...filteredOrders.map((o) => o.order_id),
							]);
							const evictIds = Object.keys(state.orderModifications)
								.map(Number)
								.filter((id) => !nextOrderIds.has(id));

							for (const id of evictIds) {
								clearModificationTimer(id);
								delete state.orderModifications[id];
							}

							recordKitchenModifications(
								state,
								previousOrders,
								filteredOrders,
							);

							state.orders = [
								...state.orders.filter((o) => !touchedIds.has(o.order_id)),
								...filteredOrders,
							];
						});
						syncTableAvailability(get().orders);
					},

					updateOrder: (order: Order) =>
						set((state) => {
							state.orders = state.orders.map((o) =>
								o.order_id === order.order_id ? order : o,
							);
						}),

					updateOrderStatus: (order_id: number, status: number) =>
						set((state) => {
							state.orders = state.orders.map((o) =>
								o.order_id === order_id ? { ...o, order_status: status } : o,
							);
						}),

					clearOrders: () => {
						clearAllOrderModifications();
						set({ orders: [] });
					},

				start: async (locationId: number, mode: OrderStoreMode = "pos") => {
					const generation = ++orderStoreStartGeneration;
					set({ location_id: locationId, mode });
					if (!locationId) return;

					// Clear any stale poll interval from a previous start() call.
					const prevPoll = get().pollInterval;
					if (prevPoll) {
						clearInterval(prevPoll);
						set({ pollInterval: null });
					}

					get().clearOrders();
					await get().fetchOrders(locationId);
					if (generation !== orderStoreStartGeneration) return;
					get().orderListener(locationId);

					// 60s: refetch orders (covers missed realtime rows) and recycle the
					// orders channel so a stuck websocket does not go silent indefinitely.
					const pollInterval = setInterval(() => {
						const loc = get().location_id;
						if (!loc) return;
						void (async () => {
							await get().fetchOrders(loc);
							if (get().location_id !== loc) return;
							get().orderListener(loc);
						})();
					}, ORDER_STORE_CONSTANTS.LISTENER_SYNC_INTERVAL_MS);
					if (generation !== orderStoreStartGeneration) {
						clearInterval(pollInterval);
						return;
					}
					set({ pollInterval });
				},

					buildOrderObjects: async (order_ids: number[]) => {
						try {
							return await fetchOrdersByIds(get().supabaseClient, order_ids);
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error(error, "error getting orders");
							}
							throw error;
						}
					},

					fetchOrders: async (location_id: number) => {
						const { startDate, endDate } = get();
						const now = new Date();
						const { startIso, endIso } =
							startDate && endDate
								? {
									startIso: startDate.toISOString(),
									endIso: endDate.toISOString(),
								}
								: {
									startIso: startOfDay(now).toISOString(),
									endIso: endOfDay(now).toISOString(),
								};
						try {
							const orders = await fetchOrdersForRange(get().supabaseClient, location_id, startIso, endIso);
							// Drop results if another `start()` switched location while we were in flight.
							if (
								get().location_id != null &&
								get().location_id !== location_id
							) {
								return;
							}
							// Atomically replace orders in a single state update so the UI never
							// sees an intermediate empty state (previously: clear then add).
								set((state) => {
									const previousOrders = state.orders.map((o) => ({
										...o,
										items: o.items.map((item) => ({ ...item })),
									}));
									const nextOrders = orders.filter((o: Order) =>
										keepForMode(state.mode, o),
									);
									recordKitchenModifications(
										state,
										previousOrders,
										nextOrders,
									);
									state.orders = nextOrders;
								});
								syncTableAvailability(get().orders);
						} catch (error) {
							console.error(error, "error fetching orders");
							LogStore.getState().error(`[Orders] Fetch failed`);
							if (error instanceof Error) LogStore.getState().reportError(error, true);
							// On error keep existing orders visible rather than clearing to empty.
						}
					},

					orderListener: (location_id: number) => {
						if (get().location_id !== location_id) return;

						const prevChannel = get().channel;
						const prevSafetyTimer = get().safetyRefetchTimer;
						const prevReconnectTimer = get().reconnectTimer;
						if (prevSafetyTimer) {
							clearTimeout(prevSafetyTimer);
							set({ safetyRefetchTimer: null });
						}
						if (prevReconnectTimer) {
							clearTimeout(prevReconnectTimer);
							set({ reconnectTimer: null });
						}
						if (prevChannel) {
							try {
								set({ channel: null });
								prevChannel.unsubscribe();
								(get().supabaseClient as any).removeChannel?.(prevChannel);
							} catch (error) {
								console.warn(error, "error unsubscribing from previous channel");
							}
						}

						const client = get().supabaseClient;
						const channel = client
							.channel(`orders-changes-${location_id}`)
							.on(
								"postgres_changes",
								{
									event: "*",
									schema: "public",
									table: "orders",
									filter: `location_id=eq.${location_id}`,
								},
									async (payload: any) => {
									const orderRow = (payload as any).new as {
										order_id?: number;
										order_method?: number;
										order_status?: number;
									} | undefined;

									if (!orderRow?.order_id) return;

									try {
										const [newOrder] = await get().buildOrderObjects([orderRow.order_id]);
										if (!newOrder) return;
										get().addOrders([newOrder]);
									} catch (error) {
										console.error(error, `error processing order #${orderRow.order_id}`);
									}
								},
							);

						// Register channel before subscribe so the first status callback
						// sees `get().channel === channel` (otherwise SUBSCRIBED can be dropped).
						set({
							channel,
							orderListenerSubscribeStatus: "subscribing",
							orderListenerSubscribeStatusAt: Date.now(),
						});

						channel.subscribe((status: string) => {
						if (get().channel !== channel) return;

						set({
							orderListenerSubscribeStatus: status,
							orderListenerSubscribeStatusAt: Date.now(),
						});

						if (status === "SUBSCRIBED") {
							LogStore.getState().info(`[Orders] Listener subscribed for location ${location_id}`);
					void LogStore.getState().trackHealthSignal(buildUniversalSignal(
						"realtime_listener_subscribed",
						{
							details: {
								location_id,
								realtime_status: status,
							},
						},
					));
							trackPosTelemetry("realtime", "orders_subscribed", undefined, {
								location_id,
							});
							if (get().logLevel <= 1) {
								console.log(
									`[OrderStore] Subscribed to orders for location ${location_id}`,
								);
							}
							// The always-on poll interval (started in start()) handles periodic
							// safety refetches. Nothing extra needed here.
							return;
						}

						trackPosTelemetry("realtime", "orders_channel_status", status, {
							location_id,
						});
					void LogStore.getState().trackHealthSignal(buildUniversalSignal(
						"realtime_listener_failed",
						{
							failureReason: `Order listener status: ${status}`,
							details: {
								location_id,
								realtime_status: status,
							},
						},
					));
						console.warn(`[OrderStore] Subscription status: ${status}. Reconnecting in 5s...`);
						const t = setTimeout(() => {
							const loc = get().location_id;
							if (loc != null) get().orderListener(loc);
						}, 5000);
						set({ reconnectTimer: t });
					});
					},

				cleanup: () => {
					clearAllOrderModifications();
					const { channel, pollInterval, safetyRefetchTimer, reconnectTimer } = get();
					if (pollInterval) {
						clearInterval(pollInterval);
						set({ pollInterval: null });
					}
					if (safetyRefetchTimer) {
						clearTimeout(safetyRefetchTimer);
						set({ safetyRefetchTimer: null });
					}
					if (reconnectTimer) {
						clearTimeout(reconnectTimer);
						set({ reconnectTimer: null });
					}
						if (channel) {
							try {
								channel.unsubscribe();
								(get().supabaseClient as any).removeChannel?.(channel);
							} catch (e) {
								console.warn(e, "error cleaning up order channel");
							}
							const prevLoc = get().location_id;
							set({
								channel: null,
								orderListenerSubscribeStatus: "cleaned_up",
								orderListenerSubscribeStatusAt: Date.now(),
							});
							if (prevLoc != null) {
							void LogStore.getState().trackHealthSignal(buildUniversalSignal(
								"realtime_listener_cleaned_up",
								{
									failureReason: "Order listener cleaned up",
									details: { location_id: prevLoc },
								},
							));
								trackPosTelemetry("realtime", "orders_channel_cleaned_up", undefined, {
									location_id: prevLoc,
								});
							}
						}
					},

					completeOrder: async (order_id: number) => {
						get().updateOrderStatus(order_id, ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED);
						try {
							await get().supabaseClient
								.from("orders")
								.update({ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED })
								.eq("order_id", order_id);
						} catch (error) {
							console.error(error, "error completing order");
							if (error instanceof Error) LogStore.getState().reportError(error);
							// rollback
							get().updateOrderStatus(order_id, ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING);
						}
					},

					// KDS bump -> writes KITCHEN_DONE; drops card immediately; rolls back on error.
					kitchenComplete: async (order_id: number) => {
						const order = get().orders.find((o) => o.order_id === order_id);
						if (!order) return;
						const prev = order.order_status;
						clearOrderModification(order_id);
						set((state) => {
							state.orders = state.orders.filter((o) => o.order_id !== order_id);
						});
						try {
							const { error } = await get().supabaseClient
								.from("orders")
								.update({ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.KITCHEN_DONE })
								.eq("order_id", order_id);
							if (error) throw error;
						} catch (error) {
							console.error(error, "error kitchen-completing order");
							if (error instanceof Error) LogStore.getState().reportError(error);
							get().addOrders([{ ...order, order_status: prev }]);
						}
					},

					createPosOrder: async (orderOverride?: Order) => {
						try {
							const cartOrder = orderOverride ?? useCartStore.getState().workingOrder;
							const locationId =
								orderOverride?.location_id ??
								LocationStore.getState().selectedLocation?.location_id;

							if (!locationId) {
								throw new Error("No location selected");
							}

							if (get().logLevel <= 1) {
								console.log("Creating POS order");
								console.log(`${API_BASE_URL}/create-order`);
							}

						void LogStore.getState().trackHealthSignal(buildUniversalSignal(
							"order_submit_started",
							{
								details: {
									location_id: locationId,
									item_count: cartOrder.items.length,
								},
							},
						));

							const headers = await authHeaders(get().supabaseClient);
							const response = await fetch(`${API_BASE_URL}/create-order`, {
								method: "POST",
								headers,
								body: JSON.stringify({
									order: {
										...cartOrder,
										method_id: ORDER_STORE_CONSTANTS.POS_METHOD_ID, // POS = 3
										location_id: locationId,
									},
									diagnosticContext:
										LogStore.getState().activeDiagnosticContext ?? undefined,
								}),
							});

							if (!response.ok) {
								const err = await response.json();
								throw new Error(err.error || `Server error: ${response.status}`);
							}

							const data = await response.json() as { orderId: number; charge?: Charge };
							const { orderId, charge } = data;
							const activeDiagnosticContext =
								LogStore.getState().activeDiagnosticContext;
							if (activeDiagnosticContext) {
								LogStore.getState().registerDiagnosticOrderContext(orderId, activeDiagnosticContext);
							}

						void LogStore.getState().trackHealthSignal(buildUniversalSignal(
							"order_submit_succeeded",
							{
								details: {
									location_id: locationId,
									order_id: orderId,
								},
							},
						));

							if (get().logLevel <= 1) {
								console.log("POS Order created with ID:", orderId);
							}

							// Optimistic update: build order object and add to store immediately
							const now = new Date();
							const newOrder: Order = {
								order_id: orderId,
								total: charge?.total,
								subtotal: charge?.subtotal,
								tax: charge?.tax,
								service_fee: charge?.service_fee,
								discount: charge?.discount,
								customer: cartOrder.customer,
								location_id: locationId,
								method_id: ORDER_STORE_CONSTANTS.POS_METHOD_ID,
								type_id: cartOrder.type_id,
								time_placed: now,
								time_requested: cartOrder.time_requested,
								order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING,
								items: cartOrder.items,
								promo_code: cartOrder.promo_code,
								charges: [],
								meta: {
									ready_at: addMinutes(now, cartOrder.time_requested || ORDER_STORE_CONSTANTS.DEFAULTS.PREP_MINUTES),
									requested_minutes: cartOrder.time_requested || ORDER_STORE_CONSTANTS.DEFAULTS.PREP_MINUTES,
									is_scheduled: false,
									is_catering: false,
									is_third_party: false,
									source: `Method ${ORDER_STORE_CONSTANTS.POS_METHOD_ID}`,
									tags: [],
								},
							};

							get().addOrders([newOrder]);
							LogStore.getState().info(`[Orders] POS order created: ${orderId}`);
							trackPosTelemetry("orders", "pos_order_created", String(orderId), {
								location_id: locationId,
							});

							return orderId;
						} catch (error) {
							if (get().logLevel <= 3) {
								console.error("Error creating POS order:", error);
							}
						void LogStore.getState().trackHealthSignal(buildUniversalSignal(
							"order_submit_failed",
							{
								failureReason:
									error instanceof Error ? error.message : String(error),
							},
						));
							LogStore.getState().error(`[Orders] POS order creation failed`);
							if (error instanceof Error) LogStore.getState().reportError(error, true);
							throw error;
						}
					},

					commitPosOrderModification: async (orderOverride?: Order) => {
						const cartOrder = orderOverride ?? useCartStore.getState().workingOrder;
						if (!cartOrder.order_id) {
							throw new Error("No source order selected for modification.");
						}

						const headers = await authHeaders(get().supabaseClient);
						const response = await fetch(
							`${API_BASE_URL}/orders/${cartOrder.order_id}/modify`,
							{
								method: "POST",
								headers,
								body: JSON.stringify({ order: cartOrder }),
							},
						);

						const data = await response.json();
						if (!response.ok) {
							throw new Error(data.error || `Server error: ${response.status}`);
						}

						if (data?.order) {
							get().updateOrder(data.order);
						}

						return data as { order: Order; diff: Order };
					},

					refundOrder: async (orderId: number, amount?: number) => {
						const headers = await authHeaders(get().supabaseClient);
						const body: Record<string, unknown> = { orderId };
						if (typeof amount === "number") body.amount = amount;

						const response = await fetch(`${API_BASE_URL}/refund`, {
							method: "POST",
							headers,
							body: JSON.stringify(body),
						});

						const data = await response.json();
						if (!response.ok) {
							throw new Error(data.error || `Server error: ${response.status}`);
						}

						// Re-fetch the order so the store reflects updated charge/status data
						const locationId = LocationStore.getState().selectedLocation?.location_id;
						if (locationId != null) {
							const refreshed = await get().buildOrderObjects([orderId]);
							if (refreshed[0]) get().updateOrder(refreshed[0]);
						}

						return data as { message: string; refundedAmount?: number };
					},

					voidOrder: async (orderId: number) => {
						const previousStatus = get().orders.find(
							(o) => o.order_id === orderId,
						)?.order_status;

						// Optimistic update
						get().updateOrderStatus(orderId, 4);

						try {
							const headers = await authHeaders(get().supabaseClient);
							const response = await fetch(
								`${API_BASE_URL}/orders/${orderId}/void`,
								{ method: "POST", headers },
							);

							if (!response.ok) {
								const data = await response.json();
								throw new Error(data.error || `Server error: ${response.status}`);
							}
						} catch (error) {
							// Revert on failure
							if (previousStatus != null) {
								get().updateOrderStatus(orderId, previousStatus);
							}
							throw error;
						}
					},

					setDateRange: (start: Date, end: Date) => {
						set({ startDate: start, endDate: end });
						const locationId =
							LocationStore.getState().selectedLocation?.location_id;
						if (locationId != null) get().fetchOrders(locationId);
					},
				}),
				{
					// New key: previously persisted `orders` caused stale UI (rehydrated before fetch).
					// Do not persist order rows — they must come from the server/realtime.
					name: "zorgo-order-store",
					partialize: () => ({}),
					storage: createJSONStorage(() => {
						const global = globalThis as any;
						return typeof global.window?.localStorage !== "undefined"
							? global.window.localStorage
							: require("@react-native-async-storage/async-storage").default;
					}),
				},
			), {
			name: "OrderStore"
		}
		),
	),
);

/** Compare prior board snapshot to incoming rows; set KDS modification highlights. */
function recordKitchenModifications(
	draft: {
		mode: OrderStoreMode;
		orders: Order[];
		orderModifications: Record<number, OrderModificationHighlight>;
	},
	previous: Order[],
	incoming: Order[],
) {
	if (draft.mode !== "kitchen") return;

	for (const order of incoming) {
		const existing = previous.find((o) => o.order_id === order.order_id);
		if (!existing) {
			if ((order.revision ?? 1) > 1) {
				draft.orderModifications[order.order_id] = {
					at: Date.now(),
					newItemIds: (order.items ?? [])
						.filter(
							(i) =>
								i.status !== "removed" && i.order_item_id != null,
						)
						.map((i) => i.order_item_id!),
				};
				scheduleOrderModificationExpiry(order.order_id);
			}
			continue;
		}
		if (!isKitchenOrderModified(existing, order)) continue;
		draft.orderModifications[order.order_id] = {
			at: Date.now(),
			newItemIds: getNewItemIds(existing, order),
		};
		scheduleOrderModificationExpiry(order.order_id);
	}
}

function clearModificationTimer(orderId: number) {
	const timer = modificationTimers[orderId];
	if (!timer) return;
	clearTimeout(timer);
	delete modificationTimers[orderId];
}

function expireOrderModification(orderId: number) {
	clearModificationTimer(orderId);
	useOrderStore.setState((state) => {
		delete state.orderModifications[orderId];
	});
}

function scheduleOrderModificationExpiry(orderId: number) {
	clearModificationTimer(orderId);
	modificationTimers[orderId] = setTimeout(
		() => expireOrderModification(orderId),
		ORDER_STORE_CONSTANTS.MODIFICATION_HIGHLIGHT_MS,
	);
}

function clearOrderModification(orderId: number) {
	expireOrderModification(orderId);
}

function clearAllOrderModifications() {
	for (const orderId of Object.keys(modificationTimers)) {
		clearModificationTimer(Number(orderId));
	}
	useOrderStore.setState((state) => {
		state.orderModifications = {};
	});
}

export const useGetOrders = () => useOrderStore((state) => state.orders);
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
