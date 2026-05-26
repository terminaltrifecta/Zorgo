import { useMemo } from "react";
import useOrderStore, {
    useGetOrders,
} from "@zorgo/universal/store/OrderStore";
import { Order } from "@zorgo";

/**
 * An order is fully paid when order_status is COMPLETED (2) or PAID (6).
 * order_status is authoritative — the server transitions it when payment clears.
 *
 * PARTIALLY_PAID (7) has successful charges but still needs more payment,
 * so it is NOT considered paid here and stays in the "needs action" bucket.
 */
export const isOrderPaid = (order: Order): boolean =>
    order.order_status === 2 || order.order_status === 6;

const byDateDesc = (a: Order, b: Order) =>
    new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime();

/** COMPLETED (2): kitchen / POS finished; excluded from Active tab. */
export const isOrderCompleted = (order: Order): boolean => order.order_status === 2;

/** CANCELLED (4): voided by staff; shown in Past tab, visually distinguished. */
export const isOrderCancelled = (order: Order): boolean => order.order_status === 4;

/**
 * Returns orders split for the home Active/Past tabs: Active = not COMPLETED (2) or CANCELLED (4);
 * Past = COMPLETED or CANCELLED. Sorted by time_placed descending; respects the store date range.
 */
export function useOrderSections() {
    const orders = useGetOrders();
    const startDate = useOrderStore((state) => state.startDate);
    const endDate = useOrderStore((state) => state.endDate);

    return useMemo(() => {
        const scoped =
            startDate && endDate
                ? orders.filter((o) => {
                      const d = new Date(o.time_placed);
                      return d >= startDate && d <= endDate;
                  })
                : orders;

        const activeOrders = scoped
            .filter((o) => !isOrderCompleted(o) && !isOrderCancelled(o))
            .sort(byDateDesc);

        const pastOrders = scoped
            .filter((o) => isOrderCompleted(o) || isOrderCancelled(o))
            .sort(byDateDesc);

        return { activeOrders, pastOrders };
    }, [orders, startDate, endDate]);
}
