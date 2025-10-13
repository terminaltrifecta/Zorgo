import { create } from "zustand";
import { Order, OrderComponent } from "@/app/config/interfaces";
import { supabase } from "@/app/lib/supabase";
import SessionStore from "./session";
import { RealtimeChannel } from "@supabase/supabase-js";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
    unsubscribeSession?: () => void;

    addOrders: (orders: Order[]) => void;
    updateOrder: (order: Order) => void;

    clearOrders: () => void;

    start: () => Promise<void>;

    buildOrderObjects: (order_ids: number[]) => Promise<void>;

    fetchedUnloadedOrders: (location_id: number) => Promise<void>;

    orderListener: (location_id: number) => void;

    completeOrder: (order_id: number) => Promise<void>;
}

const useOrderStore = create<OrderState>()(
    persist(

        (set, get) => ({

            location_id: SessionStore.getState().selectedLocation.location_id !== null ? SessionStore.getState().selectedLocation.location_id : 0,
            channel: null,

            orders: [],
            addOrders: (orders: Order[]) => { set((state) => ({ orders: [...state.orders, ...orders] })) },
            updateOrder: (order: Order) => set((state) => ({ orders: state.orders.map((o) => o.order_id === order.order_id ? order : o) })),
            clearOrders: () => set({ orders: [] }),

            start: async () => {
                const currentLocationId = SessionStore.getState().selectedLocation.location_id ?? 0;
                if (currentLocationId !== get().location_id) {
                    set({ location_id: currentLocationId });
                }
                get().clearOrders();
                await get().fetchedUnloadedOrders(currentLocationId);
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
                        get().fetchedUnloadedOrders(nextId);
                    }
                });
                set({ unsubscribeSession: unsubscribe });
            },

            buildOrderObjects: async (order_ids: number[]) => {
                try {
                    const { data, error } = await supabase
                        .from('orders')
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
                           `)
                        .in('order_id', order_ids);


                    if (error) {
                        console.log("order query error", error)
                    }
                    else if (data) {
                        const orders = data.map((raw) => {
                            const customer = Array.isArray(raw.customers) ? raw.customers[0] : raw.customers;

                            return {
                                order_id: raw.order_id,
                                customer: {
                                    customer_id: customer?.customer_id,
                                    first_name: customer?.first_name || '',
                                    last_name: customer?.last_name || '',
                                    phone: customer?.phone_number?.toString() || '',
                                    email: customer?.email
                                },
                                location_id: raw.location_id,
                                method_id: raw.order_method,
                                type_id: raw.order_type_id,
                                time_placed: raw.time_placed,
                                time_requested: raw.time_requested,
                                order_status: raw.order_status,
                                items: raw.order_items.map((item) => {
                                    const itemData = Array.isArray(item.items) ? item.items[0] : item.items;

                                    const selectedComponents = (item.order_item_selected_components || []).map((selected: any) => {
                                        const componentData = Array.isArray(selected.components) ? selected.components[0] : selected.components;

                                        return {
                                            component_id: selected.component_id,
                                            servings_per_item: 1, // Default value - adjust based on your business logic
                                            is_base: false, // These are selected components, not base components
                                            price_per_serving: selected.upcharge_price || 0,
                                            component_type: 1, // Default value - you might need to map this properly
                                            serving_weight: 1, // Default value - adjust based on your business logic
                                            name: componentData?.name || 'Unknown Component',
                                            ruleId: undefined, // You might need to track which rule this came from
                                            upcharge: selected.upcharge_price || 0
                                        } as OrderComponent;
                                        // TODO: fix default values? or interfaces? it seems like all this info is unecessary
                                    });

                                    return {
                                        item_id: item.item_id,
                                        name: itemData?.name || '',
                                        price: item.price_at_order || itemData?.price,
                                        quantity: item.quantity,
                                        notes: item.comments,
                                        components: selectedComponents // Add the selected components
                                    }
                                })
                            }
                        })
                        const ordersInStore = useOrderStore.getState().orders;
                        const ordersToAdd = orders.filter((order) => !ordersInStore.some((o) => o.order_id === order.order_id));
                        if (ordersToAdd.length > 0) {
                            useAddOrders(ordersToAdd);
                        }
                    }
                    else {
                        console.log("order query data is empty", error)
                    }

                }
                catch {
                    console.log('Error getting orders');
                    throw new Error('Error getting orders');
                }
            },

            fetchedUnloadedOrders: async (location_id: number) => {
                const { data, error } = await supabase
                    .from('orders')
                    .select('order_id')
                    .eq('location_id', location_id)

                if (error) {
                    console.log("order query error", error)
                }
                else if (data) {
                    const order_ids = data.map((raw) => {
                        return raw.order_id
                    })
                    get().buildOrderObjects(order_ids as number[]);
                }
                else {
                    console.log("order query data is empty", error)
                }
            },

            orderListener: (location_id: number) => {
                const prevChannel = get().channel;
                if (prevChannel) {
                    try { prevChannel.unsubscribe(); } catch { }
                }
                console.log("orderListener", location_id)

                const channel = supabase
                    .channel(`orders-changes-${location_id}`)
                    .on(
                        'postgres_changes',
                        {
                            event: '*',
                            schema: 'public',
                            table: 'orders',
                            filter: `location_id=eq.${location_id}`,
                        },
                        async (payload) => {
                            const order = (payload as any).new as Order | undefined;
                            if (order?.order_id) {
                                await get().buildOrderObjects([order.order_id]);
                            }
                        }
                    );

                channel.subscribe();
                set({ channel });
            },

            completeOrder: async (order_id: number) => {
                set((state) => ({
                    orders: state.orders.map((order) =>
                        order.order_id === order_id ? { ...order, order_status: 2 } : order
                    )
                }));
                try {
                    const { data, error } = await supabase
                        .from('orders')
                        .update({ order_status: 2 })
                        .eq('order_id', order_id);
                }
                catch (error) {
                    console.log("error completing order", error)
                }

            }
        }),
        {
            name: "orders",
            storage: createJSONStorage(() => AsyncStorage
            ),
            partialize: (state) => {
                return {
                    orders: state.orders,
                };
            }
        })
);

export const useGetOrders = () => useOrderStore((state) => state.orders);
export const useAddOrders = (orders: Order[]) => useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) => useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();
export const useCompleteOrder = (order_id: number) => useOrderStore.getState().completeOrder(order_id);

export default useOrderStore;