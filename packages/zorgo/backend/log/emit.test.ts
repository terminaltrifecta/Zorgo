import { describe, expect, it, vi, beforeEach } from "vitest";

const emitAgentEvent = vi.fn().mockResolvedValue(undefined);
const insert = vi.fn().mockResolvedValue({ error: null });

vi.mock("../messaging/emitAgentEvent", () => ({ emitAgentEvent }));
vi.mock("../supabase", () => ({
	createBackendSupabase: () => ({ from: () => ({ insert }) }),
}));

const { createBackendLog, api, order, website } = await import("./index");

const insertedNames = () => insert.mock.calls.map((c) => (c[0] as { event_name: string }).event_name);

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
	it("does not enqueue an invalid payload, and does not write its row", () => {
		createBackendLog("main_service").info(order.catering.requested, {
			orderId: 42,
			locationId: 7,
		} as never);

		expect(emitAgentEvent).not.toHaveBeenCalled();
		expect(insertedNames()).not.toContain("order.catering.requested");
	});

	// The drop used to be a bare console.error, so "did we lose anything?" needed a live log
	// grep. It is now an events row the dashboard can count.
	it("records a dropped payload as api.log_invalid_payload", () => {
		createBackendLog("main_service").info(order.catering.requested, {
			orderId: 42,
			locationId: 7,
		} as never);

		expect(insertedNames()).toEqual(["api.log_invalid_payload"]);
		const row = insert.mock.calls[0]?.[0] as { payload: { event: string; issues: string } };
		expect(row.payload.event).toBe("order.catering.requested");
		expect(row.payload.issues).toContain("franchiseId");
	});

	// The guard that keeps the report from reporting itself forever.
	it("does not loop when the report descriptor's own payload is invalid", () => {
		createBackendLog("main_service").info(api.log_invalid_payload, { event: 1 } as never);

		expect(insert).not.toHaveBeenCalled();
	});

	// pg-boss never got the job, so no retry covers it — this row is the only trace.
	it("records a rejected enqueue as api.log_enqueue_failed", async () => {
		emitAgentEvent.mockRejectedValueOnce(new Error("boss is not started"));

		createBackendLog("main_service").info(order.completed, {
			orderId: 42,
			franchiseId: 1,
			locationId: 7,
		});
		await new Promise((resolve) => setImmediate(resolve));

		expect(insertedNames()).toEqual(["order.completed", "api.log_enqueue_failed"]);
		const row = insert.mock.calls[1]?.[0] as { payload: { event: string; message: string } };
		expect(row.payload).toEqual({ event: "order.completed", message: "boss is not started" });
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
