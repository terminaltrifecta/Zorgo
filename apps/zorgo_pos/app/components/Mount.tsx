import { CartManager } from "../../../../shared/classes/cart_manager"
import { useEffect } from "react"
import { supabase } from "../lib/supabase"
import MenuStore from "../store/slices/menu"
import SessionStore from "../store/slices/session"
import OrderStore from "../store/slices/orders"
import PrintStore from "../store/slices/printer"
import { Platform } from "react-native"

const cartStatePort = {
}

let cartManager: CartManager<any> | null = null;

export function Mount({ franchiseId = 1 }: { franchiseId?: number }) {
    useEffect(() => {

        if (Platform.OS != "web") {
            PrintStore.getState().initializePrinters();
        }

        SessionStore.getState().start();

        cartManager = new CartManager({
            supabase,
            store: cartStatePort
        });
        cartManager.start();

        OrderStore.getState().start();
        MenuStore.getState().start();
    }, [franchiseId]);

    return null;
}

export { cartManager };