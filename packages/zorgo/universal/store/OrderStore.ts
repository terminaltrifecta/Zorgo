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
import { ORDER_STORE_CONSTANTS } from "../constants";
import { isOrderFullyPaidFromCharges } from "../utils/orderPaymentUtils";

// interface for the store
interface OrderState {
    logLevel: number;

    orders: Order[];
    channel: RealtimeChannel | null;
    safetyRefetchTimer: ReturnType<typeof setTimeout> | null;
    reconnectTimer: ReturnType<typeof setTimeout> | null;
    startDate: Date | null;
    endDate: Date | null;

    // UI state (not persisted via `partialize`)
    statusFilter: number; // 1 = preparing, 2 = ready, 3 = served, 4 = removed
    setStatusFilter: (status: number) => void;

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
    setOrderStatus: (
        order_id: number,
        nextStatus: "preparing" | "ready" | "served" | "removed" | number,
    ) => Promise<void>;
    completeOrder: (order_id: number) => Promise<void>;
    createPosOrder: () => Promise<number>;
    location_id: number | null;

    /** Last status from `channel.subscribe((status) => …)` (e.g. SUBSCRIBED, CHANNEL_ERROR). */
    orderListenerSubscribeStatus: string | null;
    /** `Date.now()` when `orderListenerSubscribeStatus` last changed. */
    orderListenerSubscribeStatusAt: number | null;
}

type OrderWorkflowStatus = "preparing" | "ready" | "served" | "removed";

const ORDER_WORKFLOW_STATUS_TO_STATUS: Record<OrderWorkflowStatus, number> = {
    preparing: ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING,
    ready: ORDER_STORE_CONSTANTS.ORDER_STATUS.READY,
    served: ORDER_STORE_CONSTANTS.ORDER_STATUS.SERVED,
    removed: ORDER_STORE_CONSTANTS.ORDER_STATUS.REMOVED,
};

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
                    name:
                        "No " +
                        (component.components?.name ?? component.name ?? ""),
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
            ...groupRuleSelections(
                orderItemRow.order_item_selected_items,
                "item",
            ),
        ],
    } as OrderItem;
};

// transform SQL order data to Order object
const mapOrderRow = (orderRow: any): Order => {
    const customer = orderRow.customers;
    const placedAt = orderRow.time_placed;
    const items = (orderRow.order_items || []).map(mapOrderItem);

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
        items,
        promo_code: orderRow.promo_code,
        charges: orderRow.charges,
    };
};

// sort orders: preparing first, then by scheduled status, then by ready time, then by order_id

// fetch orders within a time range
const fetchOrdersForRange = async (
    location_id: number,
    startIso: string,
    endIso: string,
) => {
    const { data: orderRows, error } = await supabase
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

const fetchOrdersByIds = async (order_ids: number[]) => {
    if (!order_ids.length) return [];
    const { data: orderRows, error } = await supabase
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

                    location_id: null,
                    channel: null,
                    safetyRefetchTimer: null,
                    reconnectTimer: null,
                    startDate: null,
                    endDate: null,
                    orders: [],
                    orderListenerSubscribeStatus: null,
                    orderListenerSubscribeStatusAt: null,

                    statusFilter:
                        ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING ?? 1,
                    setStatusFilter: (status: number) =>
                        set({ statusFilter: status }),

                    addOrders: (orders: Order[]) =>
                        set((state) => {
                            const activeLocationId = get().location_id;
                            const locationScoped = activeLocationId
                                ? orders.filter(
                                      (o) => o.location_id === activeLocationId,
                                  )
                                : orders;
                            // Only allow POS orders of any type OR non-POS orders that are paid (derived) or completed.
                            const filteredOrders = locationScoped.filter(
                                (o) =>
                                    o.method_id ===
                                        ORDER_STORE_CONSTANTS.POS_METHOD_ID ||
                                    isOrderFullyPaidFromCharges(o),
                            );
                            const incomingIds = new Set(
                                filteredOrders.map((o) => o.order_id),
                            );
                            state.orders = [
                                ...state.orders.filter(
                                    (o) => !incomingIds.has(o.order_id),
                                ),
                                ...filteredOrders,
                            ];
                        }),

                    updateOrder: (order: Order) =>
                        set((state) => {
                            state.orders = state.orders.map((o) =>
                                o.order_id === order.order_id ? order : o,
                            );
                        }),

                    updateOrderStatus: (order_id: number, status: number) =>
                        set((state) => {
                            state.orders = state.orders.map((o) =>
                                o.order_id === order_id
                                    ? { ...o, order_status: status }
                                    : o,
                            );
                        }),

                    clearOrders: () => set({ orders: [] }),

                    // in start()
                    start: async (locationId: number) => {
                        set({ location_id: locationId }); // store it
                        if (!locationId) return;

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
                                ? {
                                      startIso: startDate.toISOString(),
                                      endIso: endDate.toISOString(),
                                  }
                                : {
                                      startIso: subHours(
                                          new Date(),
                                          ORDER_STORE_CONSTANTS.DEFAULTS
                                              .PAST_HOURS,
                                      ).toISOString(),
                                      endIso: addHours(
                                          new Date(),
                                          ORDER_STORE_CONSTANTS.DEFAULTS
                                              .FUTURE_HOURS,
                                      ).toISOString(),
                                  };
                        try {
                            const orders = await fetchOrdersForRange(
                                location_id,
                                startIso,
                                endIso,
                            );
                            // Atomically replace orders in a single state update so the UI never
                            // sees an intermediate empty state (previously: clear then add).
                            set((state) => {
                                state.orders = orders.filter(
                                    (o) =>
                                        o.method_id ===
                                            ORDER_STORE_CONSTANTS.POS_METHOD_ID ||
                                        isOrderFullyPaidFromCharges(o) ||
                                        o.order_status ===
                                            ORDER_STORE_CONSTANTS.ORDER_STATUS
                                                .READY,
                                );
                            });
                        } catch (error) {
                            console.error(error, "error fetching orders");
                            if (error instanceof Error)
                                LogStore.getState().reportError(error);
                            // On error keep existing orders visible rather than clearing to empty.
                        }
                    },

                    orderListener: (location_id: number) => {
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
                                (supabase as any).removeChannel?.(prevChannel);
                            } catch (error) {
                                console.warn(
                                    error,
                                    "error unsubscribing from previous channel",
                                );
                            }
                        }

                        const channel = supabase
                            .channel(`orders-changes-${location_id}`)
                            .on(
                                "postgres_changes",
                                {
                                    event: "*",
                                    schema: "public",
                                    table: "orders",
                                    filter: `location_id=eq.${location_id}`,
                                },
                                async (payload) => {
                                    // If we switched locations (or restarted the listener) since
                                    // this handler was created, ignore stale events.
                                    if (get().channel !== channel) return;
                                    if (get().location_id !== location_id)
                                        return;

                                    const orderRow = (payload as any).new as
                                        | {
                                              order_id?: number;
                                              order_method?: number;
                                              order_status?: number;
                                          }
                                        | undefined;

                                    if (!orderRow?.order_id) return;

                                    try {
                                        const [newOrder] =
                                            await get().buildOrderObjects([
                                                orderRow.order_id,
                                            ]);
                                        if (!newOrder) return;
                                        if (newOrder.location_id !== location_id)
                                            return;
                                        get().addOrders([newOrder]);
                                    } catch (error) {
                                        console.error(
                                            error,
                                            `error processing order #${orderRow.order_id}`,
                                        );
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

                        channel.subscribe((status) => {
                            if (get().channel !== channel) return;

                            set({
                                orderListenerSubscribeStatus: status,
                                orderListenerSubscribeStatusAt: Date.now(),
                            });

                            if (status === "SUBSCRIBED") {
                                if (get().logLevel <= 1) {
                                    console.log(
                                        `[OrderStore] Subscribed to orders for location ${location_id}`,
                                    );
                                }
                                // safety net: refetch every 60s in case realtime silently drops
                                const prev = get().safetyRefetchTimer;
                                if (prev) clearTimeout(prev);
                                const t = setTimeout(() => {
                                    get().fetchOrders(location_id);
                                }, 60_000);
                                set({ safetyRefetchTimer: t });
                                return;
                            }

                            console.warn(
                                `[OrderStore] Subscription status: ${status}. Reconnecting in 5s...`,
                            );
                            const prevSafety = get().safetyRefetchTimer;
                            if (prevSafety) {
                                clearTimeout(prevSafety);
                                set({ safetyRefetchTimer: null });
                            }
                            const reconnectT = setTimeout(
                                () => get().orderListener(location_id),
                                5000,
                            );
                            set({ reconnectTimer: reconnectT });
                        });
                    },

                    cleanup: () => {
                        const { channel, safetyRefetchTimer, reconnectTimer } =
                            get();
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
                                (supabase as any).removeChannel?.(channel);
                            } catch (e) {
                                console.warn(
                                    e,
                                    "error cleaning up order channel",
                                );
                            }
                            set({
                                channel: null,
                                orderListenerSubscribeStatus: "cleaned_up",
                                orderListenerSubscribeStatusAt: Date.now(),
                            });
                        }
                    },

                    setOrderStatus: async (order_id, nextStatus) => {
                        const existing = get().orders.find(
                            (o) => o.order_id === order_id,
                        );
                        const prevStatus = existing?.order_status;

                        const resolvedStatus =
                            typeof nextStatus === "number"
                                ? nextStatus
                                : ORDER_WORKFLOW_STATUS_TO_STATUS[
                                      nextStatus as OrderWorkflowStatus
                                  ];

                        get().updateOrderStatus(order_id, resolvedStatus);

                        try {
                            const { error } = await supabase
                                .from("orders")
                                .update({ order_status: resolvedStatus })
                                .eq("order_id", order_id);
                            if (error) throw error;
                        } catch (error) {
                            console.error(error, "error setting order status");
                            if (error instanceof Error)
                                LogStore.getState().reportError(error);

                            // rollback to previous status (if we had it)
                            if (typeof prevStatus === "number") {
                                get().updateOrderStatus(order_id, prevStatus);
                            }
                        }
                    },

                    // Legacy wrapper kept for older call sites.
                    completeOrder: async (order_id: number) => {
                        await get().setOrderStatus(order_id, "served");
                    },

                    createPosOrder: async () => {
                        try {
                            const cartOrder =
                                useCartStore.getState().workingOrder;
                            const locationId =
                                LocationStore.getState().selectedLocation
                                    ?.location_id;

                            if (!locationId) {
                                throw new Error("No location selected");
                            }

                            if (get().logLevel <= 1) {
                                console.log("Creating POS order");
                                console.log(`${API_BASE_URL}/create-order`);
                            }

                            const headers = await getAuthHeaders();
                            const response = await fetch(
                                `${API_BASE_URL}/create-order`,
                                {
                                    method: "POST",
                                    headers,
                                    body: JSON.stringify({
                                        order: {
                                            ...cartOrder,
                                            method_id:
                                                ORDER_STORE_CONSTANTS.POS_METHOD_ID, // POS = 3
                                            location_id: locationId,
                                        },
                                    }),
                                },
                            );

                            if (!response.ok) {
                                const err = await response.json();
                                throw new Error(
                                    err.error ||
                                        `Server error: ${response.status}`,
                                );
                            }

                            const data = await response.json();
                            const orderId = data.orderId;

                            if (get().logLevel <= 1) {
                                console.log(
                                    "POS Order created with ID:",
                                    orderId,
                                );
                            }

                            // Optimistic update: build order object and add to store immediately
                            const now = new Date();
                            const newOrder: Order = {
                                order_id: orderId,
                                customer: cartOrder.customer,
                                location_id: locationId,
                                method_id: ORDER_STORE_CONSTANTS.POS_METHOD_ID,
                                type_id: cartOrder.type_id,
                                time_placed: now,
                                time_requested: cartOrder.time_requested,
                                order_status:
                                    ORDER_STORE_CONSTANTS.ORDER_STATUS
                                        .PREPARING,
                                items: cartOrder.items,
                                promo_code: cartOrder.promo_code,
                                charges: [],
                                meta: {
                                    ready_at: addMinutes(
                                        now,
                                        cartOrder.time_requested ||
                                            ORDER_STORE_CONSTANTS.DEFAULTS
                                                .PREP_MINUTES,
                                    ),
                                    requested_minutes:
                                        cartOrder.time_requested ||
                                        ORDER_STORE_CONSTANTS.DEFAULTS
                                            .PREP_MINUTES,
                                    is_scheduled: false,
                                    is_catering: false,
                                    is_third_party: false,
                                    source: `Method ${ORDER_STORE_CONSTANTS.POS_METHOD_ID}`,
                                    tags: [],
                                },
                            };

                            get().addOrders([newOrder]);

                            return orderId;
                        } catch (error) {
                            if (get().logLevel <= 3) {
                                console.error(
                                    "Error creating POS order:",
                                    error,
                                );
                            }
                            if (error instanceof Error)
                                LogStore.getState().reportError(error);
                            throw error;
                        }
                    },

                    setDateRange: (start: Date | null, end: Date | null) => {
                        set({ startDate: start, endDate: end });
                        const locationId =
                            LocationStore.getState().selectedLocation
                                ?.location_id;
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
                            orders.some(
                                (o) => !Array.isArray((o as any)?.items),
                            )
                        ) {
                            try {
                                (state as any).clearOrders?.();
                            } catch (e) {
                                // no-op: fallback to letting `start()` overwrite state later
                            }
                        }
                    },
                    partialize: (state) => ({ orders: state.orders }),
                    storage: createJSONStorage(() => {
                        const global = globalThis as any;
                        return typeof global.window?.localStorage !==
                            "undefined"
                            ? global.window.localStorage
                            : require("@react-native-async-storage/async-storage")
                                  .default;
                    }),
                },
            ),
            {
                name: "OrderStore",
            },
        ),
    ),
);
export const useGetOrders = () =>
    useOrderStore((state) => {
        const { orders, startDate, endDate, location_id } = state;

        // Defensive scoping: never surface orders from a different location.
        // Use store `location_id` when available; otherwise fall back to current selected location.
        const activeLocationId =
            location_id ?? LocationStore.getState().selectedLocation?.location_id ?? null;
        const scopedOrders =
            activeLocationId != null
                ? orders.filter((o) => o.location_id === activeLocationId)
                : orders;

        const filtered =
            startDate && endDate
                ? scopedOrders.filter((o) => {
                      const d = toDate(o.time_placed);
                      return d && d >= startDate && d <= endDate;
                  })
                : scopedOrders;

        return [...filtered].sort((a, b) => b.order_id - a.order_id);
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
export const useSetOrderStatus = () => useOrderStore.getState().setOrderStatus;

export default useOrderStore;
