import { create } from "zustand";

interface OrdersViewState {
    view: "active" | "past";
    setView: (v: "active" | "past") => void;
}

/** Shared state for the active/past order tab on the home screen. */
export const useOrdersView = create<OrdersViewState>((set) => ({
    view: "active",
    setView: (view) => set({ view }),
}));
