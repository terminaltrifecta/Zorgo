import { create } from "zustand";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage } from "zustand/middleware";
import {
	addHours,
	addMinutes,
	subHours,
	startOfDay,
	endOfDay,
	differenceInMinutes,
	isSameDay,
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
	Charge,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import { LocationStore } from ".";

interface OrderState {
	orders: Order[];
	channel: RealtimeChannel | null;
	selectedDate: Date | null;
	addOrders: (orders: Order[]) => void;
	updateOrder: (order: Order) => void;
	clearOrders: () => void;
	setSelectedDate: (date: Date | null) => void;
	start: () => Promise<void>;
	buildOrderObjects: (order_ids: number[]) => Promise<Order[]>;
	fetchOrders: (location_id: number) => Promise<void>;
	orderListener: (location_id: number) => void;
	cleanup: () => void;
	completeOrder: (order_id: number) => Promise<void>;
}


// to whoever put these here i want to kill you
const DEFAULTS = { PREP_MINUTES: 20, PAST_HOURS: 24, FUTURE_HOURS: 72 };
const THIRD_PARTY_METHODS = new Set([5, 6, 7, 8, 9, 10]);
const METHOD_LABELS: Record<number, string> = {
	1: "Kiosk",
	2: "Website",
	3: "POS",
	4: "App",
	5: "3rd Party",
	6: "DoorDash",
	7: "UberEats",
	8: "Grubhub",
	9: "Postmates",
	10: "Third-Party",
};

// Order status constants
const ORDER_STATUS = {
	PREPARING: 1,
	PAID: 6,
	PARTIALLY_PAID: 7,
};

// POS method ID - orders from POS show immediately without payment
const POS_METHOD_ID = 3;

/**
 * Determines if an order should be visible on the KDS/POS screen.
 * - POS orders (method_id=3): Show immediately (trusted employee created)
 * - Non-POS orders (kiosk, website): Only show when paid (status=6)
 * @param order - The components of order to check
 * @returns True if the order should be visible, false otherwise
 */
const shouldShowOrder = (order: { order_method?: number; order_status?: number }): boolean => {

	if (!order.order_method || !order.order_status) return false;

	return order.order_method === POS_METHOD_ID || order.order_status === ORDER_STATUS.PAID;
};

// Supabase query string: defines what fields and nested relationships to fetch from orders table
// Includes customer info, order items with their selections, components, and category data for catering detection
// Relationship: order_items → items → base_items → categories (with is_catering flag)
const ORDER_SELECT = `
	order_id, customer_id, location_id, order_method, order_type_id,
	time_placed, time_requested, order_status,

	charges (
	id, order_id, tip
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

// Utilities
const toDate = (v: any) => {
	if (!v) return undefined;
	const d =
		v instanceof Date ? v : typeof v === "string" ? parseISO(v) : new Date(v);
	return isValid(d) ? d : undefined;
};

const getUtcDayBounds = (date: Date) => ({
	startIso: startOfDay(date).toISOString(),
	endIso: endOfDay(date).toISOString(),
});

//  unintuitive
const buildQueryWindow = (selectedDate: Date | null) =>
	selectedDate
		? getUtcDayBounds(selectedDate)
		: {
			startIso: subHours(new Date(), DEFAULTS.PAST_HOURS).toISOString(),
			endIso: addHours(new Date(), DEFAULTS.FUTURE_HOURS).toISOString(),
		};


// also slop code
const normalizeRequestedTiming = (rawRequested: any, placedAt?: Date) => {
	if (!placedAt)
		return { readyAt: toDate(rawRequested), requestedMinutes: null };
	if (typeof rawRequested === "number")
		return {
			readyAt: addMinutes(placedAt, rawRequested),
			requestedMinutes: rawRequested,
		};

	const requestedAsDate = toDate(rawRequested);
	if (requestedAsDate) {
		const minutes = Math.max(differenceInMinutes(requestedAsDate, placedAt), 0);
		return { readyAt: requestedAsDate, requestedMinutes: minutes };
	}
	return {
		readyAt: addMinutes(placedAt, DEFAULTS.PREP_MINUTES),
		requestedMinutes: null,
	};
};

// slop
const deriveOrderMeta = (
	raw: any,
	items: OrderItem[],
	placedAt?: Date
): OrderMeta => {
	const { readyAt, requestedMinutes } = normalizeRequestedTiming(
		raw.time_requested,
		placedAt
	);
	const hasCateringItem = items.some((item) => item.is_catering === true);
	const sourceLabel =
		METHOD_LABELS[raw.order_method] || `Method ${raw.order_method ?? "-"}`;
	const isThirdParty =
		THIRD_PARTY_METHODS.has(raw.order_method ?? 0) ||
		sourceLabel.toLowerCase().includes("party");
	const isScheduled =
		!!readyAt && readyAt.getTime() > new Date().getTime() + 60_000;

	const tags: string[] = [];
	if (isScheduled) tags.push("scheduled");
	if (hasCateringItem) tags.push("catering");
	if (isThirdParty) tags.push("third_party");

	return {
		ready_at: readyAt,
		requested_minutes: requestedMinutes,
		is_scheduled: isScheduled,
		is_catering: hasCateringItem,
		is_third_party: isThirdParty,
		source: sourceLabel,
		tags,
	};
};

// build rule groups
const groupRuleSelections = (
	rows: any[] = [],
	type: "component" | "item"
): RuleSelection[] => {
	const grouped: Record<string, RuleSelection> = {};
	rows.forEach((row) => {
		const key = `${row.rule_id ?? 0}:${row.item_rules?.group_name ?? ""}`;
		if (!grouped[key]) {
			grouped[key] = {
				rule_id: row.rule_id ?? 0,
				group_name: row.item_rules?.group_name ?? "",
				selections: [],
			};
		}

		const data = type === "component" ? row.components : row.items;
		if (Array.isArray(data)) {
			grouped[key].selections.push(
				...data.map((s: any) => ({
					type,
					id: s.id ?? s.item_id,
					quantity: s.quantity,
					name: s.name,
					upcharge: s.upcharge,
				}))
			);
		} else if (data && typeof data === "object") {
			grouped[key].selections.push({
				type,
				id:
					type === "component"
						? (data.id ?? row.component_id)
						: (data.item_id ?? row.item_id ?? data.id),
				quantity: row.quantity ?? 1,
				name: data.name ?? "",
				upcharge: row.upcharge_price ?? 0,
			} as Selection);
		}
	});
	return Object.values(grouped);
};

// from sql data to orderItem object
const mapOrderItem = (item: any): OrderItem => {
	const itemData = Array.isArray(item.items) ? item.items[0] : item.items;
	const baseItems = Array.isArray(itemData?.base_items)
		? itemData?.base_items[0]
		: itemData?.base_items;
	const categories = Array.isArray(baseItems?.categories)
		? baseItems?.categories[0]
		: baseItems?.categories;

	const removedComponents = (item.order_item_components || [])
		.filter((c: any) => c.quantity_servings === 0)
		.map(
			(c: any) =>
				({
					id: c.component_id,
					quantity_servings: 0,
					is_base: c.is_base,
					name: "No " + (c.components?.name ?? c.name ?? ""),
				}) as OrderComponent
		);

	return {
		order_item_id: item.order_item_id,
		item_id: item.item_id,
		name: itemData?.name || "",
		price: item.price_at_order || itemData?.price,
		quantity: item.quantity,
		comments: item.comments,
		category_id: categories?.category_id,
		category_name: categories?.name,
		is_catering: categories?.is_catering ?? false,
		components: removedComponents,
		selections: [
			...groupRuleSelections(item.order_item_selected_components, "component"),
			...groupRuleSelections(item.order_item_selected_items, "item"),
		],
	} as OrderItem;
};

// map sql data to order object
const mapOrderRow = (raw: any): Order => {
	const customer = Array.isArray(raw.customers)
		? raw.customers[0]
		: raw.customers;
	const placedAt = toDate(raw.time_placed);
	const items = (raw.order_items || []).map(mapOrderItem);
	const meta = deriveOrderMeta(raw, items, placedAt);

	return {
		order_id: raw.order_id,
		customer: {
			customer_id: customer?.customer_id,
			first_name: customer?.first_name || "",
			last_name: customer?.last_name || "",
			phone: customer?.phone_number?.toString() || "",
			email: customer?.email,
		},
		location_id: raw.location_id,
		method_id: raw.order_method,
		type_id: raw.order_type_id,
		time_placed: placedAt ?? new Date(),
		time_requested:
			typeof raw.time_requested === "number"
				? raw.time_requested
				: (meta.requested_minutes ?? undefined),
		order_status: raw.order_status ?? 0,
		items,
		promo_code: raw.promo_code,
		charges: raw.charges || [],
		meta,
	};
};

const getReadyTimestamp = (order: Order): number => {
	const readyDate =
		toDate(order.meta?.ready_at) ??
		(order.time_requested
			? addMinutes(
				toDate(order.time_placed) ?? new Date(),
				order.time_requested
			)
			: undefined);
	if (readyDate) return readyDate.getTime();
	const placed = toDate(order.time_placed);
	return placed ? addMinutes(placed, DEFAULTS.PREP_MINUTES).getTime() : 0;
};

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

const fetchOrdersForRange = async (
	location_id: number,
	startIso: string,
	endIso: string
) => {
	const { data, error } = await supabase
		.from("orders")
		.select(ORDER_SELECT)
		.eq("location_id", location_id)
		.or(
			`and(time_placed.gte.${startIso},time_placed.lte.${endIso}),and(time_requested.gte.${startIso},time_requested.lte.${endIso})`
		)
		.order("time_placed", { ascending: false });
	if (error) throw error;
	// - POS orders (method=3): Always visible
	// - Non-POS orders: Only visible when paid (status=6)
	const visibleOrders = (data || []).filter(shouldShowOrder);
	return visibleOrders.map(mapOrderRow);
};

const fetchOrdersByIds = async (order_ids: number[]) => {
	if (!order_ids.length) return [];
	const { data, error } = await supabase
		.from("orders")
		.select(ORDER_SELECT)
		.in("order_id", order_ids);
	if (error) throw error;
	return (data || []).map(mapOrderRow);
};

// Store
const useOrderStore = create<OrderState>()(
	immer(
		persist(
			(set, get) => ({
				location_id: undefined,
				channel: null,
				selectedDate: null,
				orders: [],

				addOrders: (orders: Order[]) =>
					set((state) => {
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
								o.order_id === order.order_id ? order : o
							)
						);
					}),

				clearOrders: () => set({ orders: [] }),

				start: async () => {
					const locationId = LocationStore.getState().selectedLocation?.location_id;
					if (!locationId) return;

					get().clearOrders();
					await get().fetchOrders(locationId);
					get().orderListener(locationId);
				},

				buildOrderObjects: async (order_ids: number[]) => {
					try {
						return await fetchOrdersByIds(order_ids);
					} catch (error) {
						console.error("Error getting orders:", error);
						throw error;
					}
				},

				fetchOrders: async (location_id: number) => {
					const { startIso, endIso } = buildQueryWindow(get().selectedDate);
					try {
						const orders = await fetchOrdersForRange(
							location_id,
							startIso,
							endIso
						);
						set({ orders: sortOrders(orders) });
					} catch (error) {
						console.error("[OrderStore] order query error", error);
						set({ orders: [] });
					}
				},

				orderListener: (location_id: number) => {
					const prevChannel = get().channel;
					if (prevChannel) {
						try {
							set({ channel: null });
							prevChannel.unsubscribe();
						} catch (error) {
							console.warn("[OrderStore] error unsubscribing", error);
						}
					}

					const channel = supabase.channel(`orders-changes-${location_id}`).on(
						"postgres_changes",
						{ event: "*", schema: "public", table: "orders", filter: `location_id=eq.${location_id}` },
						async (payload) => {
							await new Promise((resolve) => setTimeout(resolve, 5000));
							const order_row = (payload as any).new as { order_id?: number; order_method?: number; order_status?: number } | undefined;
							if (!order_row?.order_id) return;

							if (!shouldShowOrder(order_row)) {
								return;
							}

							// Skip if we already have this order
							if (get().orders.some((o) => o.order_id === order_row.order_id)) return;

							// Skip if we already have this order
							if (get().orders.some((o) => o.order_id === order_row.order_id)) return;

							try {
								const [newOrder] = await get().buildOrderObjects([
									order_row.order_id,
								]);
								if (newOrder)
									set((state) => {
										state.orders = sortOrders([...state.orders, newOrder]);
									});
							} catch (error) {
								console.error(
									`[OrderStore] Error processing new order #${order_row.order_id}:`,
									error
								);
							}
						}
					);
					channel.subscribe((status) => {
						const state = get();

						if (state.channel !== channel) return;

						if (status === "SUBSCRIBED") {
							console.log(
								`[OrderStore] Subscribed to orders for location ${location_id}`
							);
							return;
						}
						console.warn(
							`[OrderStore] Subscription status: ${status}. Reconnecting in 5s...`
						);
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
								o.order_id === order_id ? { ...o, order_status: 2 } : o
							)
						);
					});
					try {
						await supabase
							.from("orders")
							.update({ order_status: 2 })
							.eq("order_id", order_id);
					} catch (error) {
						console.error("error completing order", error);
					}
				},

				setSelectedDate: (date: Date | null) => {
					set({ selectedDate: date });
					const loc_id = LocationStore.getState().selectedLocation?.location_id;
					if (loc_id) get().fetchOrders(loc_id);
					else console.error("ERROR: no location_id. Cannot fetch orders");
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
			}
		)
	)
);

export const useGetOrders = () =>
	useOrderStore((state) => {
		const { orders, selectedDate } = state;
		if (!selectedDate) return orders;
		const selected = new Date(selectedDate);
		return orders.filter((order) => {
			const candidateDate =
				toDate(order.meta?.ready_at) || toDate(order.time_placed);
			return candidateDate && isSameDay(candidateDate, selected);
		});
	});

export const useAddOrders = (orders: Order[]) =>
	useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) =>
	useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();
export const useCompleteOrder = (order_id: number) =>
	useOrderStore.getState().completeOrder(order_id);

export default useOrderStore;
