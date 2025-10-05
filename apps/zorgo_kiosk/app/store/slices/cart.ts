import { create } from "zustand";
import { Order, OrderItem, Customer } from "@/app/config/interfaces";

interface CartState {
    workingOrder: Order;
    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem, index: number) => void;
    setCustomer: (customer: Customer) => void;
    removeCustomerFromCart: (customer: Customer) => void;
    resetCart: () => void;
    setCustomerFirstName: (firstName: string) => void;
    setCustomerPhoneNumber: (phoneNumber: number) => void;
    getCustomerFirstName: () => string;
    getCustomerPhoneNumber: () => number;

}
const initialCart: Order = {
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

}

const useCartStore = create<CartState>()(
    (set, get) => ({
        workingOrder: initialCart,
        addItemToCart: (item: OrderItem) => set((state) => ({ workingOrder: { ...state.workingOrder, items: [...state.workingOrder.items, item] } })),
        removeItemFromCart: (item: OrderItem) => set((state) => ({ workingOrder: { ...state.workingOrder, items: state.workingOrder.items.filter((i) => i.item_id !== item.item_id) } })),
        updateItemInCart: (item: OrderItem, index: number) => set((state) => ({ workingOrder: { ...state.workingOrder, items: state.workingOrder.items.map((i, iIndex) => iIndex === index ? item : i) } })),
        setCustomer: (customer: Customer) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: customer } })),
        removeCustomerFromCart: (customer: Customer) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: { first_name: "", last_name: "", phone: "", email: "" } } })),
        resetCart: () => set((state) => ({ workingOrder: initialCart })),
        setCustomerFirstName: (firstName: string) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: { ...state.workingOrder.customer, first_name: firstName } } })),
        setCustomerPhoneNumber: (phoneNumber: number) => set((state) => ({ workingOrder: { ...state.workingOrder, customer: { ...state.workingOrder.customer, phone: phoneNumber.toString() } } })),
        getCustomerFirstName: () => get().workingOrder.customer.first_name,
        getCustomerPhoneNumber: () => parseInt(get().workingOrder.customer.phone),
    }),
);

export const { setCustomer, setCustomerFirstName, setCustomerPhoneNumber } = useCartStore.getState();


export default useCartStore;