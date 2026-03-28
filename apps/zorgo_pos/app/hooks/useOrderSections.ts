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

/**
 * Returns orders split into unpaid (open/active) and paid (completed) groups,
 * each sorted by time_placed descending. Applies the store's optional date-range
 * filter so the CalendarModal keeps working as before.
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

        const unpaidOrders = scoped
            .filter((o) => !isOrderPaid(o))
            .sort(byDateDesc);

        const paidOrders = scoped
            .filter((o) => isOrderPaid(o))
            .sort(byDateDesc);

        return { unpaidOrders, paidOrders };
    }, [orders, startDate, endDate]);
}
