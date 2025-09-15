import { create } from "zustand";
import { MenuItem } from "@/app/config/interfaces";
import { devtools, persist } from "zustand/middleware";

interface MenuState {
    menu: MenuItem[];
    lastUpdatedAt: Date;
    setMenuData: (menu: MenuItem[]) => void;
    setLastUpdatedAt: (lastUpdatedAt: Date) => void;
}

const MenuStore = create<MenuState>()(
    (set, get) => ({
        menu: [],
        lastUpdatedAt: new Date(0),

        getLastUpdatedAt: () => get().lastUpdatedAt,
        setMenuData: (menu: MenuItem[]) => set({ menu }),
        setLastUpdatedAt: (lastUpdatedAt: Date) => set({ lastUpdatedAt }),
    }),

);

export const useGetMenu = () => MenuStore((state) => state.menu);
export const useGetLastUpdatedAt = () => MenuStore((state) => state.lastUpdatedAt);
export const setMenu = (menu: MenuItem[]) => MenuStore.getState().setMenuData(menu);
export const setLastUpdatedAt = (lastUpdatedAt: Date) => MenuStore.getState().setLastUpdatedAt(lastUpdatedAt);

export default MenuStore;