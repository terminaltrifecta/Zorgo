import { useEffect, useRef } from "react";
import type { Order } from "@zorgo/universal/interfaces";
import { autoPrintOrder } from "@zorgo/native/store/PrinterStore";
import { openNewOrderModal } from "../components/ModalMounter";
import { log } from "../../lib/log";
import { device } from "@zorgo/universal/log";

export function usePosIncomingOrderPrinting({
	orders,
	timeInitialized,
}: {
	orders: Order[];
	timeInitialized: () => unknown;
}) {
	const seenIncomingOrderIdsRef = useRef<Set<number>>(new Set());


	useEffect(() => {
		if (!orders || orders.length === 0) return;

		const initializedAt = timeInitialized();
		if (!initializedAt) return;
		const appStartMs = new Date(initializedAt as any).getTime();
		if (isNaN(appStartMs)) return;

		const newOrders = orders.filter(
			(order) =>
				(order.order_status === 1 || order.order_status === 6) &&
				new Date(order.time_placed as any).getTime() > appStartMs,
		);

		if (newOrders.length === 0) return;

		newOrders.forEach((order) => {
			if (!seenIncomingOrderIdsRef.current.has(order.order_id)) {
				seenIncomingOrderIdsRef.current.add(order.order_id);

				// only show modal for WEBSITE or KIOSK
				if (order.method_id === 1 || order.method_id === 2) {
					openNewOrderModal(() => {
						log.info(device.order_acknowledged, {
							orderId: order.order_id,
							method_id: order.method_id ?? null,
						});
					});
				}

				log.info(device.order_received, {
					orderId: order.order_id,
					method_id: order.method_id ?? null,
				});

				// always auto print
				autoPrintOrder(order);
			}
		});
	}, [orders, timeInitialized]);
}
