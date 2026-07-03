import { useEffect, useRef } from "react";
import type { Order } from "@zorgo/universal/interfaces";
import PrinterStore, { autoPrintOrder } from "@zorgo/native/store/PrinterStore";
import { openNewOrderModal } from "../components/ModalMounter";

export function usePosIncomingOrderPrinting({
	orders,
	timeInitialized,
}: {
	orders: Order[];
	timeInitialized: () => unknown;
}) {
	const seenIncomingOrderIdsRef = useRef<Set<number>>(new Set());

	// Reactive subscription — re-renders (and re-runs the effect) when a printer connects or disconnects
	const hasPrinters = PrinterStore((state) =>
		Array.from(state.printers.values()).some(
			(p) => p.info.isConnnected.value === true,
		),
	);

	useEffect(() => {
		if (!hasPrinters) return;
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
					openNewOrderModal(() => {});
				}

				// always auto print
				autoPrintOrder(order);
			}
		});
	}, [orders, timeInitialized, hasPrinters]);
}
