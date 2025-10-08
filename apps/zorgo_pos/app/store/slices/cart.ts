import { create } from "zustand";
import { Order, OrderItem, Customer } from "@/app/config/interfaces";
import { supabase } from "@/app/lib/supabase";

interface CartState {
    workingOrder: Order;
    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem) => void;
    addCustomerToCart: (customer: Customer) => void;
    removeCustomerFromCart: (customer: Customer) => void;
    fetchCustomer: (phone: string) => Promise<Customer | null>;
    getCustomerFirstName: () => string;

}

const useCartStore = create<CartState>()(
    (set, get) => ({
        workingOrder: {
            time_placed: new Date(),
            customer: {
                first_name: "",
                last_name: "",
                phone: "",
                email: "",
            },
            location_id: 0,
            order_status: 0,
            method_id: 0,
            order_id: 0,
            type_id: 0,
            items: [],
        },
        addItemToCart: (item: OrderItem) => set((state) => ({ workingOrder: { ...state.workingOrder, items: [...state.workingOrder.items, item] } })),
        removeItemFromCart: (item: OrderItem) => set((state) => ({ workingOrder: { ...state.workingOrder, items: state.workingOrder.items.filter((i) => i.item_id !== item.item_id) } })),
        updateItemInCart: (item: OrderItem) => set((state) => ({ workingOrder: { ...state.workingOrder, items: state.workingOrder.items.map((i) => i.item_id === item.item_id ? item : i) } })),
        addCustomerToCart: (customer: Customer) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: customer } })),
        removeCustomerFromCart: (customer: Customer) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: { first_name: "", last_name: "", phone: "", email: "" } } })),
        fetchCustomer: async (phone: string) => {
            const { data, error } = await supabase.from("customers").select("*").eq("phone_number", phone).limit(1).single()

            if (data) {
                return data as Customer;
            }
            else {
                const phone = get().workingOrder.customer.phone;
                const first_name = get().workingOrder.customer.first_name;
                const { data, error } = await supabase.from("customers").insert({ first_name: first_name, phone: phone, }).select().single();
                return data as Customer;
            }

        },
        getCustomerFirstName: () => get().workingOrder.customer.first_name,

    }),

);


export default useCartStore;

export const useFetchCustomer = (phone: string) => useCartStore.getState().fetchCustomer(phone);
export const useGetCustomerFirstName = () => useCartStore.getState().getCustomerFirstName();