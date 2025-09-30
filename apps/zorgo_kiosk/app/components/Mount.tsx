import { MenuManager } from "../../../../shared/classes/menu_manager"
import { CartManager } from "../../../../shared/classes/cart_manager"
// THIS IS IMPORTING THE MENU MANAGER FROM THE MONOREPO LEVEL ^^^^

import { supabase } from "../lib/supabase"
import MenuStore from "../store/slices/menu"
import CartStore from "../store/slices/cart"
import { MenuItem, Category, OrderItem } from "../config/interfaces"

// this file mounts classes and utilities that need to be initialized globally

// assigning real reducers from kiosk zustand to generic reducers inside the menu manager
const menuStatePort = {
    getLastUpdatedAt: () => MenuStore.getState().lastUpdatedAt,
    setMenu: (m: MenuItem[]) => MenuStore.getState().setMenuData(m),
    setCategoryData: (c: Category[]) => MenuStore.getState().setCategoryData(c),
    setLastUpdatedAt: (d: Date) => MenuStore.getState().setLastUpdatedAt(d),
};

const cartStatePort = {
    addItemToCart: (item: OrderItem) => CartStore.getState().addItemToCart(item),
    removeItemFromCart: (item: OrderItem) => CartStore.getState().removeItemFromCart(item),
    updateItemInCart: (item: OrderItem, index: number) => CartStore.getState().updateItemInCart(item, index),
};

export async function Mount({ franchiseId = 1 }: { franchiseId?: number }) {

    const menuManager = new MenuManager({
        supabase,
        store: menuStatePort,
        franchise_id: franchiseId,
    });
    menuManager.start();

    const cartManager = new CartManager({
        store: cartStatePort,
    });
    cartManager.start();

    return null;


} 