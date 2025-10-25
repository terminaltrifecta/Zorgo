import { create } from "zustand";
import { Order, OrderComponent } from "../interfaces";
import { supabase } from "../lib/supabase";
import SessionStore from "./SessionStore";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { endOfDay, formatISO, startOfDay, subHours } from "date-fns";
import { immer } from "zustand/middleware/immer";

/*
order store that does work BUT i will say that devtools breaks the app so theres no good way
to look whats inside the store when ur running it

because devtools is in the same library as zustand persist, persist 
has not been implemeneted either because it also breaks shit
*/

interface OrderState {
  orders: Order[];
  location_id: number;
  channel: RealtimeChannel | null;
  selectedDate: Date | null;
  unsubscribeSession?: () => void;

  addOrders: (orders: Order[]) => void;
  updateOrder: (order: Order) => void;
  sortOrders: (orders: Order[]) => Order[];

  clearOrders: () => void;
  setSelectedDate: (date: Date | null) => void;
  start: () => Promise<void>;

  buildOrderObjects: (order_ids: number[]) => Promise<Order[]>;

  fetchOrders: (location_id: number) => Promise<void>;

  orderListener: (location_id: number) => void;

  completeOrder: (order_id: number) => Promise<void>;
}

const useOrderStore = create<OrderState>()(
  immer(
    persist(
      (set, get) => ({
        location_id:
          SessionStore.getState().selectedLocation.location_id !== null
            ? SessionStore.getState().selectedLocation.location_id
            : 0,
        channel: null,
        selectedDate: null,
        orders: [],
        addOrders: (orders: Order[]) => {
          set((state) => ({ orders: [...state.orders, ...orders] }));
        },
        updateOrder: (order: Order) =>
          set((state) => ({
            orders: state.orders.map((o) =>
              o.order_id === order.order_id ? order : o
            ),
          })),
        sortOrders: (orders: Order[]) => {
          // Sort by order_id descending first
          const sorted = [...orders].sort((a, b) => b.order_id - a.order_id);
          // Then separate by status: status 1 first, then the rest
          return [
            ...sorted.filter((order) => order.order_status === 1),
            ...sorted.filter((order) => order.order_status !== 1),
          ];
        },
        clearOrders: () => set({ orders: [] }),

        start: async () => {
          const currentLocationId =
            SessionStore.getState().selectedLocation.location_id ?? 0;
          if (currentLocationId !== get().location_id) {
            set({ location_id: currentLocationId });
          }
          get().clearOrders();
          await get().fetchOrders(currentLocationId);
          get().orderListener(currentLocationId);

          const existingUnsub = get().unsubscribeSession;
          if (existingUnsub) existingUnsub();

          const unsubscribe = SessionStore.subscribe((state, prevState) => {
            const nextId = state.selectedLocation.location_id ?? 0;
            const prevId = prevState.selectedLocation.location_id ?? 0;

            const nextUser = state.user;
            const prevUser = prevState.user;

            if (nextId !== prevId || nextUser !== prevUser) {
              set({ location_id: nextId });
              get().clearOrders();
              get().orderListener(nextId);
              get().fetchOrders(nextId);
            }
          });
          set({ unsubscribeSession: unsubscribe });
        },

        buildOrderObjects: async (order_ids: number[]): Promise<Order[]> => {
          try {
            const { data, error } = await supabase
              .from("orders")
              .select(
                `order_id,
                            customer_id, 
                            location_id,
                            order_method,
                            order_type_id,
                            time_placed,
                            time_requested,
                            order_status,
                    
                            customers (
                                customer_id,
                                first_name,
                                last_name,
                                phone_number,
                                email
                            ),
                    
                            order_items (
                                order_item_id,
                                item_id,
                                quantity,
                                price_at_order,
                                order_id,
                                comments,
                                items (
                                    item_id,
                                    name,
                                    price
                                ),
                                order_item_selected_components (
                                    order_item_id,
                                    component_id,
                                    quantity,
                                    upcharge_price,
                                    components (
                                        id,
                                        name
                                    )
                                )
                            )
                           `
              )
              .in("order_id", order_ids);

            if (error || !data || data.length === 0) {
              console.log("order query error", error);
            }

            let orders = data?.map((raw) => {
              const customer = Array.isArray(raw.customers)
                ? raw.customers[0]
                : raw.customers;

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
                time_placed: raw.time_placed,
                time_requested: raw.time_requested,
                order_status: raw.order_status,
                items: raw.order_items.map((item) => {
                  const itemData = Array.isArray(item.items)
                    ? item.items[0]
                    : item.items;

                  const selectedComponents = (
                    item.order_item_selected_components || []
                  ).map((selected: any) => {
                    const componentData = Array.isArray(selected.components)
                      ? selected.components[0]
                      : selected.components;

                    return {
                      component_id: selected.component_id,
                      servings_per_item: 1, // Default value - adjust based on your business logic
                      is_base: false, // These are selected components, not base components
                      price_per_serving: selected.upcharge_price || 0,
                      component_type: 1, // Default value - you might need to map this properly
                      serving_weight: 1, // Default value - adjust based on your business logic
                      name: componentData?.name || "Unknown Component",
                      ruleId: undefined, // You might need to track which rule this came from
                      upcharge: selected.upcharge_price || 0,
                    } as OrderComponent;
                    // TODO: fix default values? or interfaces? it seems like all this info is unecessary
                  });

                  return {
                    item_id: item.item_id,
                    name: itemData?.name || "",
                    price: item.price_at_order || itemData?.price,
                    quantity: item.quantity,
                    notes: item.comments,
                    components: selectedComponents, // Add the selected components
                  };
                }),
              };
            });

            // sort the orders by order_id descending first
            orders = orders?.sort((a, b) => b.order_id - a.order_id) || [];
            orders = [
              // sort the orders by status_id so that 1 is first then the rest
              ...orders.filter((order) => order.order_status === 1),
              ...orders.filter((order) => order.order_status !== 1),
            ];

            return orders;
          } catch {
            console.log("Error getting orders");
            throw new Error("Error getting orders");
          }
        },

        //fetches all orders for the selected location on the selected date
        fetchOrders: async (location_id: number) => {
          const selectedDate = get().selectedDate;

          let data;
          let error;
          // TODO: make it only select for that date

          if (selectedDate) {
            const startOfToday = startOfDay(selectedDate);
            const endOfToday = endOfDay(selectedDate);

            const { data: dataTemp, error: errorTemp } = await supabase
              .from("orders")
              .select("order_id")
              .eq("location_id", location_id)
              .gte("time_placed", formatISO(startOfToday))
              .lte("time_placed", formatISO(endOfToday));

            data = dataTemp;
            error = errorTemp?.message;
          } else {
            const now = new Date();
            const startTime = subHours(now, 24);

            const { data: dataTemp, error: errorTemp } = await supabase
              .from("orders")
              .select("order_id")
              .eq("location_id", location_id)
              .gte("time_placed", formatISO(startTime))
              .lte("time_placed", formatISO(now));
            data = dataTemp;
            error = errorTemp?.message;
          }

          if (error || !data || data.length === 0) {
            console.log("order query error", error);
          }

          const order_ids =
            data?.map((raw) => {
              return raw.order_id;
            }) || [];

          const orders = await get().buildOrderObjects(order_ids as number[]);
          console.log(
            "Orders were changed to fit",
            selectedDate,
            "to",
            orders.length,
            "orders"
          );
          set({ orders: orders });
        },

        orderListener: (location_id: number) => {
          const prevChannel = get().channel;
          if (prevChannel) {
            try {
              prevChannel.unsubscribe();
            } catch { }
          }
          console.log("orderListener", location_id);

          const channel = supabase.channel(`orders-changes-${location_id}`).on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "orders",
              filter: `location_id=eq.${location_id}`,
            },
            async (payload) => {
              console.log(
                "LISTENER TRIGGERED ================================="
              );
              console.log("orderListener", payload);
              console.log(
                "===================================================="
              );
              const order_row = (payload as any).new as Order | undefined;
              if (order_row?.order_id) {
                const newOrders = await get().buildOrderObjects([
                  order_row.order_id,
                ]);
                console.log("ORDERRRR", newOrders);

                if (newOrders.length > 0) {
                  const newOrder = newOrders[0];
                  const currentOrders = get().orders;

                  // Check if order already exists
                  const existingOrderIndex = currentOrders.findIndex(
                    (o) => o.order_id === newOrder.order_id
                  );

                  if (existingOrderIndex !== -1) {
                    // Update existing order
                    console.log("Updating existing order:", newOrder.order_id);
                    set((state) => ({
                      orders: state.orders.map((o) =>
                        o.order_id === newOrder.order_id ? newOrder : o
                      ),
                    }));
                  } else {
                    // Add new order and re-sort
                    console.log("Adding new order:", newOrder.order_id);
                    const updatedOrders = [...currentOrders, newOrder];
                    console.log("DIFFERENCE BETWEEN ORDERS", updatedOrders.length - currentOrders.length);
                    const sortedOrders = get().sortOrders(updatedOrders);
                    set({ orders: sortedOrders });
                  }
                }
              }
            }
          );

          channel.subscribe();
          set({ channel });
        },

        completeOrder: async (order_id: number) => {
          set((state) => ({
            orders: state.orders.map((order) =>
              order.order_id === order_id
                ? { ...order, order_status: 2 }
                : order
            ),
          }));
          try {
            const { data, error } = await supabase
              .from("orders")
              .update({ order_status: 2 })
              .eq("order_id", order_id);
          } catch (error) {
            console.log("error completing order", error);
          }
          const sortedOrders = get().sortOrders(get().orders);
          set({ orders: sortedOrders });
        },

        setSelectedDate: (date: Date | null) => {
          set({ selectedDate: date });
          get().fetchOrders(get().location_id);
          // replace the orders in the order store with the orders for the selected date
        },
      }),
      {
        name: "orders",
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (state) => {
          return {
            orders: state.orders,
          };
        },
      }
    )
  )
);

export const useGetOrders = () => useOrderStore((state) => state.orders);
export const useAddOrders = (orders: Order[]) =>
  useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) =>
  useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();
export const useCompleteOrder = (order_id: number) =>
  useOrderStore.getState().completeOrder(order_id);

export default useOrderStore;
