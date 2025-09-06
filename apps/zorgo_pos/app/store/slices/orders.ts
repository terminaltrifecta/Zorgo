//zustand order slice

import { create } from "zustand";
import { persist, devtools } from "zustand/middleware";
import { Order } from "@/app/config/interfaces";

interface OrderState {
    orders: Order[];
    addOrders: (orders: Order[]) => void;
    updateOrder: (order: Order) => void;
    clearOrders: () => void;
    getOrderIds: () => number[];
}

const useOrderStore = create<OrderState>()(
    devtools(
        persist(
            (set, get) => ({
                orders: [],
                addOrders: (orders: Order[]) => set((state) => ({ orders: [...state.orders, ...orders] })),
                updateOrder: (order: Order) => set((state) => ({ orders: state.orders.map((o) => o.order_id === order.order_id ? order : o) })),
                clearOrders: () => set({ orders: [] }),
                getOrderIds: () => get().orders.map((order) => order.order_id),
            }),
            {
                name: "zorgo-pos-orders", // unique storage key
                partialize: (state) => ({
                    orders: state.orders,
                }),
                onRehydrateStorage: () => {
                    console.log("Rehydrating orders store...");
                    return (state, error) => {
                        if (error) {
                            console.error("Failed to rehydrate orders store:", error);
                        } else {
                            console.log("Orders store rehydrated successfully");
                        }
                    };
                },
            }
        ),
        { name: "OrderStore" }
    )
);

export const getOrders = () => useOrderStore((state) => state.orders);
export const getOrderIds = () => useOrderStore((state) => state.getOrderIds());
export const addOrders = (orders: Order[]) => useOrderStore.getState().addOrders(orders);
export const updateOrder = (order: Order) => useOrderStore.getState().updateOrder(order);
export const clearOrders = () => useOrderStore.getState().clearOrders();

export default useOrderStore;