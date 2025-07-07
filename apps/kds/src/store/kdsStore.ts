import { create } from "zustand";
import { supabase } from "../lib/supabase";
import type { Order, OrderedItem, ComponentSelection } from "../types/interfaces";
import { fetchOrderObjects, fetchSingleOrder } from "../utils/asyncUtils";

interface ComponentSummaryItem {
  component_id: number;
  component_name: string;
  total_needed: number;
}

interface KdsState {
  activeOrders: Order[];
  pastOrders: Order[];
  componentsSummary: ComponentSummaryItem[];
  loading: boolean;
  error: string | null;
  init: (locationId: number) => Promise<void>;
  markOrderComplete: (orderId: number) => Promise<void>;
  refreshSummary: () => void;
}

export const useKdsStore = create<KdsState>((set, get) => ({
  activeOrders: [],
  pastOrders: [],
  componentsSummary: [],
  loading: true,
  error: null,

  init: async (locationId: number) => {
    try {
      set({ loading: true, error: null });
      // 1) Load current "Being Prepared" orders (status_id = 1)
      const orders = await fetchOrderObjects({ status_id: 1, location_id: locationId });
      set({ activeOrders: orders, loading: false });
      // compute summary
      useKdsStore.getState().refreshSummary();

      // 2) Setup realtime subscription
      const channel = supabase
        .channel(`kds-orders-${locationId}`)
        .on(
          "postgres_changes",
          { schema: "staging", table: "orders", event: "INSERT", filter: `location_id=eq.${locationId}` },
          async (payload: any) => {
            if ((payload.new as any).order_status !== 1) return; // only active orders
            const orderId = (payload.new as any).order_id;
            const [order] = await fetchSingleOrder(orderId);
            set({ activeOrders: [...get().activeOrders, order] });
            useKdsStore.getState().refreshSummary();
          }
        )
        .on(
          "postgres_changes",
          { schema: "staging", table: "orders", event: "UPDATE", filter: `location_id=eq.${locationId}` },
          async (payload: any) => {
            const updated = payload.new as any;
            const statusId = updated.order_status;
            const orderId = updated.order_id;
            if (statusId === 2) {
              // moved to complete
              set((state) => ({
                activeOrders: state.activeOrders.filter((o) => o.order_id !== orderId),
                pastOrders: [
                  ...(state.pastOrders.length > 50 ? state.pastOrders.slice(0, 49) : state.pastOrders),
                  state.activeOrders.find((o) => o.order_id === orderId)!,
                ],
              }));
              useKdsStore.getState().refreshSummary();
            }
          }
        )
        .subscribe();

      // store channel for later cleanup
      (useKdsStore as any).channel = channel;
    } catch (err: any) {
      console.error(err);
      set({ error: err.message ?? "Unknown error", loading: false });
    }
  },

  markOrderComplete: async (orderId: number) => {
    // optimistic update
    set((state) => ({
      activeOrders: state.activeOrders.filter((o) => o.order_id !== orderId),
      pastOrders: [...state.pastOrders, state.activeOrders.find((o) => o.order_id === orderId)!],
    }));
    try {
      const { error } = await supabase
        .schema("staging")
        .from("orders")
        .update({ order_status: 2 })
        .eq("order_id", orderId);
      if (error) throw new Error(error.message);
    } catch (err) {
      console.error(err);
      // revert optimistic update on failure
      set((state) => ({
        pastOrders: state.pastOrders.filter((o) => o.order_id !== orderId),
        activeOrders: [...state.activeOrders, state.pastOrders.find((o) => o.order_id === orderId)!],
        error: (err as any).message ?? "Failed to update order status",
      }));
    }
    useKdsStore.getState().refreshSummary();
  },

  // helper inside store
  refreshSummary: () => {
    const summaryMap = new Map<number, ComponentSummaryItem>();
    const orders = get().activeOrders;
    orders.forEach((order) => {
      order.items.forEach((item: OrderedItem) => {
        item.components.forEach((comp: ComponentSelection) => {
          if (!summaryMap.has(comp.component_id)) {
            summaryMap.set(comp.component_id, {
              component_id: comp.component_id,
              component_name: comp.component_name,
              total_needed: comp.quantity,
            });
          } else {
            const existing = summaryMap.get(comp.component_id)!;
            existing.total_needed += comp.quantity;
            summaryMap.set(comp.component_id, existing);
          }
        });
      });
    });
    set({ componentsSummary: Array.from(summaryMap.values()) });
  },
} as any)); 