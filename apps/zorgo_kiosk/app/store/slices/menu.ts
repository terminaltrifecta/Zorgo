import { create } from "zustand";
import { Category, MenuItem } from "@/app/config/interfaces";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface MenuState {
    menu: MenuItem[];
    getMenu: () => MenuItem[];
    setMenuData: (menu: MenuItem[]) => void;


    categoryData: Category[];
    getCategoryData: () => Category[];
    setCategoryData: (categoryData: Category[]) => void;

    lastUpdatedAt: Date;
    setLastUpdatedAt: (lastUpdatedAt: Date) => void;
}

const MenuStore = create<MenuState>()(
    persist(
        devtools(
            (set, get) => ({
                menu: [],
                setMenuData: (menu: MenuItem[]) => set({ menu }),
                getMenu: () => get().menu,

                categoryData: [],
                setCategoryData: (categoryData: Category[]) => set({ categoryData: categoryData }),
                getCategoryData: () => get().categoryData,

                lastUpdatedAt: new Date(0),
                getLastUpdatedAt: () => get().lastUpdatedAt,

                setLastUpdatedAt: (lastUpdatedAt: Date) => set({ lastUpdatedAt }),

            }),
            { name: "menu-store" }
        ),
        { name: "menu-store" },
    )
);

export const useGetMenu = () => MenuStore((state) => state.menu);
export const setMenu = (menu: MenuItem[]) => MenuStore.getState().setMenuData(menu);

export const useGetLastUpdatedAt = () => MenuStore((state) => state.lastUpdatedAt);
export const setLastUpdatedAt = (lastUpdatedAt: Date) => MenuStore.getState().setLastUpdatedAt(lastUpdatedAt);

export const useGetCategoryData = () => MenuStore((state) => state.categoryData);
export const setCategoryData = (categoryData: Category[]) => MenuStore.getState().setCategoryData(categoryData);


export default MenuStore;