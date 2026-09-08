import { describe, expect, it } from "vitest";
import type { DetailedOrder } from "../interfaces";
import type { EventRow } from "../log";
import { forCustomer } from "./orderView";

function mkEvent(event_name: string, overrides: Partial<EventRow> = {}): EventRow {
	return {
		id: 1,
		created_at: "2026-08-01T00:00:00Z",
		severity: "info",
		event_name,
		source: "backend",
		service: null,
		device_id: null,
		session_id: null,
		request_id: null,
		franchise_id: null,
		location_id: null,
		user_id: "user-1",
		anonymous_id: null,
		customer_id: null,
		order_id: 42,
		payload: { via: "email_link", userId: "user-1" },
		stack_trace: null,
		...overrides,
	} as EventRow;
}

function mkOrder(overrides: Partial<DetailedOrder> = {}): DetailedOrder {
	return {
		order_id: 42,
		is_catering: false,
		events: [],
		actorNames: { "user-1": "Paul K." },
		...overrides,
	} as unknown as DetailedOrder;
}

describe("forCustomer", () => {
	it("drops actorNames and kitchen-only events", () => {
		const order = mkOrder({
			events: [mkEvent("order.confirmed"), mkEvent("device.order_acknowledged")],
		});

		const result = forCustomer(order);

		expect(result.actorNames).toBeUndefined();
		expect(result.events.map((e) => e.event_name)).toEqual(["order.confirmed"]);
	});

	it("strips staff-attribution payload from events it keeps", () => {
		const order = mkOrder({ events: [mkEvent("order.confirmed")] });

		expect(forCustomer(order).events[0]!.payload).toEqual({});
	});

	it("drops the misleading order.placed/order.completed pair for a catering order", () => {
		const order = mkOrder({
			is_catering: true,
			events: [mkEvent("order.placed"), mkEvent("order.catering.requested"), mkEvent("order.completed")],
		});

		expect(forCustomer(order).events.map((e) => e.event_name)).toEqual(["order.catering.requested"]);
	});

	it("keeps order.placed/order.completed for a non-catering order", () => {
		const order = mkOrder({
			is_catering: false,
			events: [mkEvent("order.placed"), mkEvent("order.completed")],
		});

		expect(forCustomer(order).events.map((e) => e.event_name)).toEqual(["order.placed", "order.completed"]);
	});
});
