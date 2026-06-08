import { useMemo } from "react";
import type { Order } from "../interfaces";
import { ORDER_STORE_CONSTANTS } from "../constants";
import useOrderStore from "../store/OrderStore";

const { PREPARING, PAID, PARTIALLY_PAID } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
const KITCHEN_STATUSES = new Set([PREPARING, PAID, PARTIALLY_PAID]);

export function useKdsOrders(): Order[] {
	const allOrders = useOrderStore((state) => state.orders);

	return useMemo(
		() => allOrders.filter((o) => KITCHEN_STATUSES.has(o.order_status)),
		[allOrders],
	);
}