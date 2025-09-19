import { create } from "zustand";
import { Order, OrderItem, Customer } from "@/app/config/interfaces";

interface CartState {
    workingOrder: Order;
    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem) => void;
    addCustomerToCart: (customer: Customer) => void;
    removeCustomerFromCart: (customer: Customer) => void;

}

const useCartStore = create<CartState>()(
    (set, get) => ({
        workingOrder: {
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
    }),

);


export default useCartStore;