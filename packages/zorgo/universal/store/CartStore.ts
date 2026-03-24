import { create } from "zustand";
import { Order, OrderItem, Customer, Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import { calculateOrderTotal } from "../utils/priceUtils";
import LocationStore from "./LocationStore";
import { getStorage } from "../utils/misc";
import { API_BASE_URL } from "../constants";

interface CartState {
    workingOrder: Order;
    selectedTip?: number;
    selectedPromotion?: Promotion;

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

    // promo support
    setPromoCode: (code: string | undefined) => void;

    setTip: (tip: number) => void;

    getAnonCustomer: () => Customer;

    // short URL cart hydration
    setCartFromURL: (slug: string, apiKey?: string) => Promise<boolean>;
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
                        LocationStore.getState().selectedLocation
                            ?.location_id || 0, // this should be overridden by the set values
                    order_status: 1, // preparing (ignored + set by backend)
                    method_id: 1, // kiosk
                    order_id: 0, // set after create-order is called
                    type_id: 1,
                    items: [],
                    promo_code: undefined,
                    charges: [],
                },

                addItem: (item: OrderItem) =>
                    set((state) => {
                        console.log(
                            "adding item",
                            JSON.stringify(item, null, 2),
                        );
                        state.workingOrder.items.push(item);
                    }),

                setTip: (tip: number) =>
                    set((state) => {
                        state.selectedTip = tip;
                    }),

                removeItem: (index: number) =>
                    set((state) => {
                        const item = state.workingOrder.items[index];
                        console.log(
                            "removing item",
                            JSON.stringify(item, null, 2),
                        );

                        state.workingOrder.items.splice(index, 1);
                    }),

                updateItem: (item: OrderItem, index: number) =>
                    set((state) => {
                        // set the item at the index to the provided item
                        state.workingOrder.items[index] = item;
                    }),

                setCustomer: (customer: Customer) =>
                    set((state) => {
                        state.workingOrder.customer = customer;
                    }),

                // used to check if a customer exists
                getCustomer: async (phone: string) => {
                    console.log("CartStore.getCustomer called with:", phone);

                    const { data, error } = await supabase
                        .from("customers")
                        .select("*")
                        .eq("phone_number", phone)
                        .limit(1)
                        .single();
                    console.log("customer retrieved", data);
                    if (error) {
                        console.log("Error fetching customer:", error);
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
                    console.log("creating customer", customer);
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
                },

                // used to maintain this
                setLocationId: (location_id: number) =>
                    set((state) => {
                        state.workingOrder.location_id = location_id;
                    }),

                // used to set the order type
                setOrderType: (type_id: number) =>
                    set((state) => {
                        state.workingOrder.type_id = type_id;
                    }),

                setPromoCode: (code: string | undefined) =>
                    set((state) => {
                        console.log(
                            "KJSDFKJSDFJKDFSJDFSKJLDFSKJLDFS SETTING PROMOTION",
                            code,
                        );
                        state.workingOrder.promo_code = code;
                    }),

                // upon order completion, resets the order
                resetOrder: () =>
                    set((state) => ({
                        workingOrder: {
                            ...state.workingOrder,
                            location_id:
                                LocationStore.getState().selectedLocation
                                    ?.location_id,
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
                        selectedTip: undefined,
                    })),

                setOrder: (order: Order) =>
                    set((state) => {
                        state.workingOrder = order;
                    }),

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

                        const res = await fetch(`${API_BASE_URL}/s/${slug}`, {
                            headers,
                        });
                        if (!res.ok) return false;

                        const { cart_data, promotion_id } = await res.json();
                        if (!cart_data) return false;

                        set((state) => {
                            state.workingOrder = {
                                ...state.workingOrder,
                                ...cart_data,
                                order_id: 0, // reset -- this will be a new order
                                order_status: 1, // preparing
                            };
                            if (promotion_id) {
                                state.workingOrder.promo_code =
                                    String(promotion_id);
                            }
                        });
                        return true;
                    } catch (err) {
                        console.error(
                            "[CartStore] setCartFromURL failed:",
                            err,
                        );
                        return false;
                    }
                },
            })),
        ),
        {
            name: "cart",
            storage: createJSONStorage(() => getStorage()),
            partialize: (state) => ({ workingOrder: state.workingOrder }),
        },
    ),
);

export default useCartStore;

export function setTip(number: number) {
    useCartStore.getState().setTip(number);
}
