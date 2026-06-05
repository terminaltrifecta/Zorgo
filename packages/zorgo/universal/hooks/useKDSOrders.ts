import { useMemo } from "react";
import type { Order } from "../interfaces";
import useOrderStore from "../store/OrderStore";

export function useKdsOrders(): Order[] {
    const allOrders = useOrderStore(state => state.orders);

    return useMemo(() => {
        // Hide completed (2), cancelled (4), and kitchen-done (9) from KDS
        return allOrders.filter(o => o.order_status !== 2 && o.order_status !== 4 && o.order_status !== 9);
    }, [allOrders]);
  }