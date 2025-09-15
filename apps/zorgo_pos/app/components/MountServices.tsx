// file for mounting listeners
import { useEffect } from "react";
import { OrderManager } from "@/app/utils/supabase/order_utils";
import { MenuManager } from "../utils/supabase/menu";

//invisible component that mounts listeners
export default function MountServices() {
    const orderManager = new OrderManager(1);
    const menuManager = new MenuManager(1);

    useEffect(() => {
        orderManager.start().catch(console.error);
        menuManager.start().catch(console.error);
        return () => {
            orderManager.stop().catch(console.error);
            menuManager.stop().catch(console.error);
        };

    }, []);
    return null;
}

