import { create } from "zustand";
import { useMemo } from "react";
import useOrderStore, { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { Order } from "@zorgo";
import { localDayOrderBounds } from "@zorgo/universal";
import { isOrderFullyPaidFromCharges } from "@zorgo/universal/utils/orderPaymentUtils";
import { isToday } from "date-fns";

export type FilterStatus = "active" | "completed" | "voided" | "refunded";

export const FILTER_STATUS_LABELS: Record<FilterStatus, string> = {
	active: "Active",
	completed: "Completed",
	voided: "Voided",
	refunded: "Refunded",
};

// ── Status predicates ─────────────────────────────────────────────────────────

export const isOrderPaid = (order: Order): boolean =>
	order.order_status === 2 || isOrderFullyPaidFromCharges(order);

export const isOrderPartiallyPaid = (order: Order): boolean => {
	if (isOrderFullyPaidFromCharges(order)) return false;
	const paid = (order.charges ?? []).reduce(
		(sum, c) => (c?.charge_status === 1 ? sum + (c.total || 0) : sum),
		0,
	);
	return paid > 0;
};

export const isOrderCompleted = (order: Order): boolean =>
	order.order_status === 2;

export const isOrderCancelled = (order: Order): boolean =>
	order.order_status === 4;

export const isOrderRefunded = (order: Order): boolean =>
	order.order_status === 5;

export const isOrderKitchenDone = (order: Order): boolean =>
	order.order_status === 9;

export const isOrderActive = (order: Order): boolean =>
	!isOrderCompleted(order) && !isOrderCancelled(order) && !isOrderRefunded(order);

// ── Filter bucket mapping ─────────────────────────────────────────────────────

function getFilterStatus(order: Order): FilterStatus {
	if (isOrderCancelled(order)) return "voided";
	if (isOrderRefunded(order)) return "refunded";
	if (isOrderCompleted(order)) return "completed";
	return "active";
}

// ── Sorting ───────────────────────────────────────────────────────────────────

const STATUS_PRIORITY: Record<FilterStatus, number> = {
	active: 0,
	completed: 1,
	voided: 2,
	refunded: 3,
};

const byStatusThenDateDesc = (a: Order, b: Order) => {
	const afs = getFilterStatus(a);
	const bfs = getFilterStatus(b);
	const diff = STATUS_PRIORITY[afs] - STATUS_PRIORITY[bfs];
	if (diff !== 0) return diff;
	if (afs === "active" && bfs === "active") {
		const aReady = isOrderKitchenDone(a) ? 0 : 1;
		const bReady = isOrderKitchenDone(b) ? 0 : 1;
		if (aReady !== bReady) return aReady - bReady;
	}
	return new Date(b.time_placed).getTime() - new Date(a.time_placed).getTime();
};

// ── Store ─────────────────────────────────────────────────────────────────────

interface OrderFiltersState {
	statuses: FilterStatus[];
	selectedDate: Date | null; // null = today
	setStatuses: (statuses: FilterStatus[]) => void;
	setSelectedDate: (date: Date | null) => void;
	reset: () => void;
}

export const useOrderFilters = create<OrderFiltersState>()((set, get) => ({
	statuses: ["active"],
	selectedDate: null,

	setStatuses: (statuses) => set({ statuses }),

	setSelectedDate: (date) => {
		const isPast = date !== null && !isToday(date);
		const currentStatuses = get().statuses;

		let nextStatuses = currentStatuses;
		if (isPast && currentStatuses.includes("active")) {
			nextStatuses = currentStatuses.filter((s) => s !== "active");
			if (nextStatuses.length === 0) nextStatuses = ["completed"];
		} else if (!isPast && !currentStatuses.includes("active")) {
			// Returning to today: restore active
			nextStatuses = ["active"];
		}

		set({ selectedDate: date, statuses: nextStatuses });

		const { start, end } = localDayOrderBounds(date ?? new Date());
		useOrderStore.getState().setDateRange(start, end);
	},

	reset: () => {
		set({ statuses: ["active"], selectedDate: null });
		const { start, end } = localDayOrderBounds(new Date());
		useOrderStore.getState().setDateRange(start, end);
	},
}));

export const useIsDefaultFilters = () =>
	useOrderFilters(
		(s) =>
			s.statuses.length === 1 &&
			s.statuses[0] === "active" &&
			s.selectedDate === null,
	);

// ── Derived hook ──────────────────────────────────────────────────────────────

export function useFilteredOrders(): Order[] {
	const orders = useGetOrders();
	const statuses = useOrderFilters((s) => s.statuses);

	return useMemo(
		() =>
			orders
				.filter((order) => statuses.includes(getFilterStatus(order)))
				.sort(byStatusThenDateDesc),
		[orders, statuses],
	);
}
