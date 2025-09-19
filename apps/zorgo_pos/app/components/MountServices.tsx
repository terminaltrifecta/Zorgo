// file for mounting listeners
import { useEffect } from "react";
import { OrderManager } from "@/app/utils/supabase/order_utils";
import { initializePaymentSystem } from "@/app/utils/paymentUtils";
import { TerminalConnector } from "./TerminalConnector";

//invisible component that mounts listeners
export default function MountServices() {
    const manager = new OrderManager(1);
    useEffect(() => {
        // Initialize order management
        manager.start().catch(console.error);

        // Initialize payment system
        initializePaymentSystem().catch(console.error);

        return () => {
            manager.stop().catch(console.error);
        };
    }, []);
    return <TerminalConnector />;
}

