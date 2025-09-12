import { create } from "zustand";
import { Order } from "@/app/config/interfaces";

/*
order store that does work BUT i will say that devtools breaks the app so theres no good way
to look whats inside the store when ur running it

because devtools is in the same library as zustand persist, persist 
has not been implemeneted either because it also breaks shit
*/

interface OrderState {
    orders: Order[];
    addOrders: (orders: Order[]) => void;
    updateOrder: (order: Order) => void;
    clearOrders: () => void;
}

const useOrderStore = create<OrderState>()(
    (set, get) => ({
        orders: [],
        addOrders: (orders: Order[]) => set((state) => ({ orders: [...state.orders, ...orders] })),
        updateOrder: (order: Order) => set((state) => ({ orders: state.orders.map((o) => o.order_id === order.order_id ? order : o) })),
        clearOrders: () => set({ orders: [] }),
    }),

);

export const useGetOrders = () => useOrderStore((state) => state.orders);
export const useAddOrders = (orders: Order[]) => useOrderStore.getState().addOrders(orders);
export const useUpdateOrder = (order: Order) => useOrderStore.getState().updateOrder(order);
export const useClearOrders = () => useOrderStore.getState().clearOrders();

export default useOrderStore;