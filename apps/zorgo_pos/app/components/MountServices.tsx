// file for mounting listeners
import { useEffect } from "react";
import { OrderManager } from "@/app/utils/supabase/order_utils";

//invisible component that mounts listeners
export default function MountServices() {
    const manager = new OrderManager(1);
    useEffect(() => {
        manager.start().catch(console.error);
        return () => {
            manager.stop().catch(console.error);
        };
    }, []);
    return null;
}

