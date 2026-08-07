import { describe, expect, it, vi } from "vitest";

const send = vi.fn().mockResolvedValue("job-1");
vi.mock("./boss", () => ({ getBoss: async () => ({ send }) }));

const { emitAgentEvent } = await import("./emitAgentEvent");

type SendCall = [string, Record<string, unknown>, Record<string, unknown>];
const lastSend = () => send.mock.calls.at(-1) as SendCall;

describe("emitAgentEvent", () => {
	it("enqueues on agent-events with the payload round-tripped", async () => {
		send.mockClear();

		await emitAgentEvent({
			eventName: "order.catering.requested",
			franchiseId: 1,
			locationId: 7,
			payload: { orderId: 42 },
		});

		const [queue, data] = lastSend();
		expect(queue).toBe("agent-events");
		expect(data).toEqual({
			eventName: "order.catering.requested",
			franchiseId: 1,
			locationId: 7,
			payload: { orderId: 42 },
		});
	});

	it("dedupes an order-scoped event on eventName:orderId", async () => {
		send.mockClear();

		await emitAgentEvent({
			eventName: "order.catering.confirmed",
			franchiseId: 1,
			payload: { orderId: 42 },
		});

		expect(lastSend()[2]).toMatchObject({
			singletonKey: "order.catering.confirmed:42",
			singletonSeconds: 3600,
		});
	});

	// Regression guard: a franchise-keyed debounce would drop all but one stock change per hour.
	it("leaves inventory.stock_changed unkeyed so every deduction fires", async () => {
		send.mockClear();

		await emitAgentEvent({
			eventName: "inventory.stock_changed",
			franchiseId: 1,
			locationId: 7,
			payload: { franchiseId: 1, locationId: 7 },
		});

		const options = lastSend()[2];
		expect(options).not.toHaveProperty("singletonKey");
		expect(options).not.toHaveProperty("singletonSeconds");
	});

	it("retries every send", async () => {
		send.mockClear();

		await emitAgentEvent({ eventName: "agent.test", franchiseId: 1, payload: {} });
		expect(lastSend()[2]).toMatchObject({ retryLimit: 3, retryBackoff: true });

		await emitAgentEvent({
			eventName: "order.placed",
			franchiseId: 1,
			payload: { orderId: 9 },
		});
		expect(lastSend()[2]).toMatchObject({ retryLimit: 3, retryBackoff: true });
	});
});
