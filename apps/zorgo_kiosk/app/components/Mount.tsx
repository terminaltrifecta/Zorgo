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


// Create instances at module level so they can be exported
let menuManager: MenuManager<MenuItem, Category> | null = null;
let cartManager: CartManager<any> | null = null;

export async function Mount({ franchiseId = 1 }: { franchiseId?: number }) {

    menuManager = new MenuManager({
        supabase,
        store: menuStatePort,
        franchise_id: franchiseId,
    });
    menuManager.start();

    cartManager = new CartManager({
        supabase,
        store: CartStore.getState()

    });
    cartManager.start();

    return null;
}

// Export the instances
export { menuManager, cartManager };
