import { describe, expect, it, vi, beforeEach } from "vitest";

const emitAgentEvent = vi.fn().mockResolvedValue(undefined);
const insert = vi.fn().mockResolvedValue({ error: null });

vi.mock("../messaging/emitAgentEvent", () => ({ emitAgentEvent }));
vi.mock("../supabase", () => ({
	createBackendSupabase: () => ({ from: () => ({ insert }) }),
}));

const { createBackendLog, order, website } = await import("./index");

describe("createBackendLog emit", () => {
	beforeEach(() => {
		emitAgentEvent.mockClear();
		insert.mockClear();
	});

	it("enqueues and inserts for an actionable descriptor", () => {
		createBackendLog("main_service").info(order.catering.requested, {
			orderId: 42,
			franchiseId: 1,
			locationId: 7,
		});

		expect(emitAgentEvent).toHaveBeenCalledWith({
			eventName: "order.catering.requested",
			franchiseId: 1,
			locationId: 7,
			payload: { orderId: 42, franchiseId: 1, locationId: 7 },
		});
		expect(insert).toHaveBeenCalledTimes(1);
	});

	it("inserts only for a non-actionable descriptor", () => {
		createBackendLog("main_service").info(website.page_viewed, { path: "/menu" });

		expect(emitAgentEvent).not.toHaveBeenCalled();
		expect(insert).toHaveBeenCalledTimes(1);
	});

	// The failure mode of the whole phase: a missing franchiseId must not reach the queue,
	// because handleTriggerJob would fan the job out to every franchise on the platform.
	it("does neither for an invalid payload", () => {
		createBackendLog("main_service").info(order.catering.requested, {
			orderId: 42,
			locationId: 7,
		} as never);

		expect(emitAgentEvent).not.toHaveBeenCalled();
		expect(insert).not.toHaveBeenCalled();
	});

	it("lifts orderId onto the events row's order_id column", () => {
		createBackendLog("main_service").info(order.completed, {
			orderId: 42,
			franchiseId: 1,
			locationId: 7,
		});

		expect(insert.mock.calls[0]?.[0]).toMatchObject({ order_id: 42, event_name: "order.completed" });
	});
});
