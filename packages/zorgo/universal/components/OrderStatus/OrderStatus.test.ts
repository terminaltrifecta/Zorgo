import { describe, expect, it } from "vitest";
import { ORDER_STORE_CONSTANTS } from "../../constants";
import type { DetailedOrder } from "../../interfaces";
import type { EventRow } from "../../log";
import {
	ORDER_STATUS_DEFAULT_ITEM_CLASSES,
	deriveApproval,
	deriveOrderStatus,
	isConfirmable,
	mergeOrderStatusItemClasses,
} from "./OrderStatus";

const S = ORDER_STORE_CONSTANTS.ORDER_STATUS;

function event(overrides: Partial<EventRow>): EventRow {
	return {
		id: 1,
		created_at: "2026-08-21T00:00:00.000Z",
		severity: "info",
		event_name: "order.placed",
		source: "backend",
		service: null,
		device_id: null,
		session_id: null,
		request_id: null,
		franchise_id: null,
		location_id: null,
		user_id: null,
		anonymous_id: null,
		customer_id: null,
		order_id: 1,
		payload: {},
		stack_trace: null,
		...overrides,
	} as EventRow;
}

function order(overrides: Partial<DetailedOrder>): DetailedOrder {
	return {
		order_id: 1,
		location_id: 10,
		customer: {},
		method_id: 1,
		type_id: 1,
		time_placed: new Date(),
		items: [],
		order_status: S.REQUESTED,
		is_catering: true,
		charges: [],
		events: [],
		...overrides,
	} as unknown as DetailedOrder;
}

describe("deriveOrderStatus", () => {
	it("labels a catering order awaiting its confirm as 'Awaiting approval'", () => {
		expect(deriveOrderStatus(order({ order_status: S.REQUESTED }))).toEqual({
			label: "Awaiting approval",
			color: "blue",
		});
	});

	it("labels a confirmed order 'Confirmed'", () => {
		expect(deriveOrderStatus(order({ order_status: S.CONFIRMED }))).toEqual({
			label: "Confirmed",
			color: "green",
		});
	});

	it("a cancelled catering order reads 'Rejected', not 'Cancelled'", () => {
		expect(deriveOrderStatus(order({ order_status: S.CANCELLED, is_catering: true }))).toEqual({
			label: "Rejected",
			color: "red",
		});
	});

	it("a cancelled non-catering order reads 'Cancelled'", () => {
		expect(deriveOrderStatus(order({ order_status: S.CANCELLED, is_catering: false }))).toEqual({
			label: "Cancelled",
			color: "red",
		});
	});

	it("labels a paid order 'Paid'", () => {
		expect(deriveOrderStatus(order({ order_status: S.PAID }))).toEqual({ label: "Paid", color: "green" });
	});
});

describe("isConfirmable", () => {
	it("a catering order sitting in REQUESTED is confirmable", () => {
		expect(isConfirmable(order({ is_catering: true, order_status: S.REQUESTED }))).toBe(true);
	});

	it("a non-catering order sitting in STAGING is confirmable", () => {
		expect(isConfirmable(order({ is_catering: false, order_status: S.STAGING }))).toBe(true);
	});

	it("an already-confirmed catering order is not confirmable — clicking again would just no-op", () => {
		expect(isConfirmable(order({ is_catering: true, order_status: S.CONFIRMED }))).toBe(false);
	});

	it("a cancelled order is not confirmable", () => {
		expect(isConfirmable(order({ is_catering: true, order_status: S.CANCELLED }))).toBe(false);
	});
});

describe("deriveApproval", () => {
	it("returns null when no approval-relevant event exists — the load-bearing empty state", () => {
		expect(deriveApproval(order({ events: [event({ event_name: "order.placed" })] }))).toBeNull();
	});

	it("returns null for a brand-new order with no events at all", () => {
		expect(deriveApproval(order({ events: [] }))).toBeNull();
	});

	it("a lone 'requested' event reads as status 'requested' with no actor", () => {
		const result = deriveApproval(
			order({ events: [event({ event_name: "order.catering.requested", payload: {} })] }),
		);
		expect(result).toMatchObject({ status: "requested", actorName: null });
	});

	it("attributes a dashboard confirm to the resolved actor name, not the raw userId", () => {
		const result = deriveApproval(
			order({
				events: [
					event({ event_name: "order.catering.requested", created_at: "2026-08-21T00:00:00.000Z" }),
					event({
						id: 2,
						event_name: "order.catering.confirmed",
						created_at: "2026-08-21T01:00:00.000Z",
						payload: { via: "dashboard", userId: "u1" },
					}),
				],
				actorNames: { u1: "Paul Manager" },
			}),
		);
		expect(result).toEqual({
			status: "confirmed",
			via: "dashboard",
			when: "2026-08-21T01:00:00.000Z",
			actorName: "Paul Manager",
		});
	});

	it("falls back to the raw userId when no name join is available", () => {
		const result = deriveApproval(
			order({
				events: [event({ event_name: "order.catering.confirmed", payload: { via: "dashboard", userId: "u1" } })],
			}),
		);
		expect(result?.actorName).toBe("u1");
	});

	it("attributes a POS confirm to the device, not a person", () => {
		const result = deriveApproval(
			order({
				events: [event({ event_name: "order.catering.confirmed", payload: { via: "pos", deviceId: 3 } })],
			}),
		);
		expect(result).toMatchObject({ status: "confirmed", via: "pos", actorName: "Device #3" });
	});

	it("a request followed by a cancel reads as 'rejected', reflecting the terminal event", () => {
		const result = deriveApproval(
			order({
				events: [
					event({ event_name: "order.catering.requested", created_at: "2026-08-21T00:00:00.000Z" }),
					event({ id: 2, event_name: "order.canceled", created_at: "2026-08-21T01:00:00.000Z", payload: {} }),
				],
			}),
		);
		expect(result).toMatchObject({ status: "rejected" });
	});
});

describe("mergeOrderStatusItemClasses", () => {
	it("replaces the slots it is given and keeps the rest", () => {
		const slots = mergeOrderStatusItemClasses({ root: "text-foreground" });
		expect(slots.root).toBe("text-foreground");
		expect(slots.eventTime).toBe(ORDER_STATUS_DEFAULT_ITEM_CLASSES.eventTime);
	});

	it("merges one color's keys without dropping its siblings", () => {
		const slots = mergeOrderStatusItemClasses({ colors: { green: { text: "text-forest" } } });
		expect(slots.colors.green.text).toBe("text-forest");
		expect(slots.colors.green.bg).toBe(ORDER_STATUS_DEFAULT_ITEM_CLASSES.colors.green.bg);
		expect(slots.colors.red).toEqual(ORDER_STATUS_DEFAULT_ITEM_CLASSES.colors.red);
	});

	it("ignores undefined overrides rather than clobbering a default", () => {
		expect(mergeOrderStatusItemClasses({ root: undefined }).root).toBe(ORDER_STATUS_DEFAULT_ITEM_CLASSES.root);
	});
});
