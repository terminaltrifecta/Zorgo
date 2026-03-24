import { ORDER_STORE_CONSTANTS } from "../constants";
import { Order } from "../interfaces";
import { calculateOrderTotal } from "./priceUtils";

/**
 * Legacy-compatible "fully paid" determination.
 *
 * Historically `order_status === 6` was used as a shortcut for "paid".
 * Otherwise we sum completed charges (`charge_status === 1`) and compare
 * against the order subtotal (in cents).
 */
export function isOrderFullyPaidFromCharges(order: Order): boolean {
    if (order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID)
        return true;

    // If we can't determine the order total, don't assume it's paid.
    const items = order?.items ?? [];
    const orderSubtotal =
        typeof order.subtotal === "number"
            ? order.subtotal
            : calculateOrderTotal({ ...order, items } as Order);
    if (orderSubtotal == null) return false;

    // Treat $0 orders as paid.
    if (orderSubtotal <= 0) return true;

    const charges = order.charges ?? [];
    const amountPaid = charges.reduce((sum, c) => {
        // In backend/webhook + cash flows: `1 = complete/paid`, `2 = pending`, `3 = refunded`.
        if (c?.charge_status !== 1) return sum;
        return sum + (c.subtotal || 0);
    }, 0);

    return amountPaid >= orderSubtotal;
}
