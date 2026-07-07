"use client";
import { MenuStore } from "@zorgo/universal/store";

// old useCart + useItemCustomization
export function useCart() {

}

// location setting and stuff
export function useLocation() {

}

// menu data, read only
export function useMenu() {
    const items = MenuStore(state => state.items)
    const categories = MenuStore(state => state.categories)

    return {
        items,
        categories,
    }
}

// promotions
export function usePromotions() {

}

// customer + tracking + recommendations
export function useCustomer() {

}