import { create } from "zustand";
import { Order, OrderComponent } from "../interfaces";
import { supabase } from "../lib/supabase";
import SessionStore from "./SessionStore";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { endOfDay, formatISO, startOfDay, subHours } from "date-fns";
import { immer } from "zustand/middleware/immer";

interface OrderState {
  orders: Order[];
  location_id: number;
  channel: RealtimeChannel | null; // Current realtime channel for receiving orders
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
        },

        buildOrderObjects: async (order_ids: number[]): Promise<Order[]> => {
          try {
            const { data, error } = await supabase
              .from("orders")
              .select(`
                order_id,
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

                    order_item_components (
                        order_item_id,
                        component_id,
                        quantity_servings,
                        is_base,
                        components (
                            id,
                            name
                        )
                      )
                )
                `
              )
              .in("order_id", order_ids);

            if (error) {
              console.error("Supabase query error:", error);
              throw error;
            }

            if (!data || data.length === 0) {
              console.log("No orders found for the given order_ids");
              return [];
            }

            let orders = data.map((raw) => {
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
                items: (raw.order_items || []).map((item) => {
                  const itemData = Array.isArray(item.items)
                    ? item.items[0]
                    : item.items;

                  const components = (
                    item.order_item_components || []
                  ).map((c: any) => {
                    // Safely get component name
                    const componentName = c.components?.[0]?.name || c.components?.name || "Unknown Component";

                    // display "no" or "extra" based on quantity_servings
                    switch (c.quantity_servings) {
                      case 0:
                        return {
                          component_id: c.component_id,
                          quantity_servings: c.quantity_servings,
                          is_base: c.is_base,
                          name: "No " + componentName,
                        } as OrderComponent;
                      case 1:
                        return {
                          component_id: c.component_id,
                          quantity_servings: c.quantity_servings,
                          is_base: c.is_base,
                          name: componentName,
                        } as OrderComponent;
                      case 2:
                        return {
                          component_id: c.component_id,
                          quantity_servings: c.quantity_servings,
                          is_base: c.is_base,
                          name: "Extra " + componentName,
                        } as OrderComponent;
                      default:
                        return {
                          component_id: c.component_id,
                          quantity_servings: c.quantity_servings,
                          is_base: c.is_base,
                          name: componentName,
                        } as OrderComponent;
                    }
                  });

                  return {
                    item_id: item.item_id,
                    name: itemData?.name || "",
                    price: item.price_at_order || itemData?.price,
                    quantity: item.quantity,
                    notes: item.comments,
                    components: components,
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
          } catch (error) {
            console.error("Error getting orders:", error);
            console.error("Full error details:", JSON.stringify(error, null, 2));
            throw error;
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
          // Prevent duplicate listeners - unsubscribe from existing channel first
          if (get().channel) {
            get().channel?.unsubscribe();
          }

          console.log("Subscribing to channel for location:", location_id);

          // Create channel with same config as webhook for compatibility
          const channel = supabase.channel(`location-${location_id}`, {
            config: {
              broadcast: {
                self: false,
              },
            }
          });

          console.log("Channel created for location:", location_id);

          // Store channel reference to prevent duplicates
          set({ channel });

          channel.on(
            "broadcast",
            {
              event: "new-order",
            },

            // verify this device of this location recieved the order
            async ({ payload: newOrderId }) => {
              console.log("Order received for location:", location_id);
              // Send acknowledgement
              channel.send({
                type: "broadcast",
                event: "acknowledgement",
                payload: {
                  orderId: newOrderId,
                  deviceId: SessionStore.getState().deviceId
                },
              });

              console.log("Acknowledgement sent for order:", newOrderId);

              // order storing and data fetching
              const orderId = newOrderId as number;
              console.log(`[OrderStore] Fetching order details for order #${orderId}`);

              console.log("Fetching order details for order:", orderId);

              // make sure order isnt already in the store
              if (get().orders.some((order) => order.order_id === newOrderId)) {
                console.log("Order already in store, skipping");
                return;
              } else {
                try {
                  const newOrder = (await get().buildOrderObjects([orderId]))[0];

                  console.log("New order object built:", newOrder);

                  if (!newOrder) {
                    console.error(`[OrderStore] Failed to build order object for order #${orderId}`);
                    return;
                  }

                  console.log(`[OrderStore] Successfully fetched order #${orderId}, adding to store`);
                  const currentOrders = get().orders;
                  const updatedOrders = [...currentOrders, newOrder];
                  const sortedOrders = get().sortOrders(updatedOrders);
                  set({ orders: sortedOrders });
                  console.log(`[OrderStore] Order #${orderId} added to store. Total orders: ${sortedOrders.length}`);
                } catch (error) {
                  console.error(`[OrderStore] Error processing new order #${orderId}:`, error);
                }

              }


            }
          );

          channel.subscribe();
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
