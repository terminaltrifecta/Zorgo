import { useEffect } from "react"
import { supabase } from "../lib/supabase"
import MenuStore from "../store/slices/menu"
import SessionStore from "../store/slices/session"
import OrderStore from "../store/slices/orders"
import PrintStore from "../store/slices/printer"
import { Platform } from "react-native"
import Receipt from "./Receipt"


export function Mount() {


    useEffect(() => {


        if (Platform.OS != "web") {
            PrintStore.getState().initializeManager();
            PrintStore.getState().initializeReceipts();
        }


        SessionStore.getState().start();

        OrderStore.getState().start();
        MenuStore.getState().start();
        console.log("Mount");


    }, []);


    // Subscribe to store slices so component re-renders when data loads/changes
    const orders = OrderStore((state) => state.orders);
    const receiptTemplates = PrintStore((state) => state.receiptTemplates);
    const orderInQuestion = PrintStore((state) => state.orderInQuestion);

    if (receiptTemplates.length > 0 && orderInQuestion) {
        return <Receipt order={orderInQuestion} receiptTemplate={receiptTemplates[0]} />;
    }

    return null;
}
export default Mount;