import { beforeEach, describe, expect, it, vi } from "vitest";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import type { SkillTriggerContext } from "../../engine/types";

const h = vi.hoisted(() => ({
	order: null as { order_status: number } | null,
	mirrorCalls: [] as number[],
	retractCalls: [] as number[],
	mirrorError: null as Error | null,
	retractError: null as Error | null,
}));

vi.mock("@zorgo/backend/orders/fetch", () => ({
	fetchOrder: async () => h.order,
}));

vi.mock("@zorgo/backend/integrations/outbound", () => ({
	mirrorOrder: async (orderId: number) => {
		h.mirrorCalls.push(orderId);
		if (h.mirrorError) throw h.mirrorError;
	},
	retractOrder: async (orderId: number) => {
		h.retractCalls.push(orderId);
		if (h.retractError) throw h.retractError;
	},
}));

import { onTrigger } from "./trigger";

const PAID = ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID;
const PARTIALLY_PAID = ORDER_STORE_CONSTANTS.ORDER_STATUS.PARTIALLY_PAID;

function eventContext(eventName: string, eventPayload: Record<string, unknown>): SkillTriggerContext {
	return {
		supabase: {} as any,
		franchiseId: 2,
		locationId: 3,
		skillConfig: {},
		invokedBy: { type: "event", eventName, eventPayload },
	};
}

beforeEach(() => {
	h.order = null;
	h.mirrorCalls = [];
	h.retractCalls = [];
	h.mirrorError = null;
	h.retractError = null;
});

describe("integrationMirror onTrigger", () => {
	it("ignores non-event invocations", async () => {
		const result = await onTrigger({
			supabase: {} as any,
			franchiseId: 2,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});
		expect(result).toEqual([]);
		expect(h.mirrorCalls).toEqual([]);
	});

	it("ignores a payload with no orderId", async () => {
		const result = await onTrigger(eventContext("order.paid", {}));
		expect(result).toEqual([]);
		expect(h.mirrorCalls).toEqual([]);
	});

	it("mirrors a fully paid order", async () => {
		h.order = { order_status: PAID };
		const result = await onTrigger(eventContext("order.paid", { orderId: 1 }));
		expect(h.mirrorCalls).toEqual([1]);
		expect(result).toEqual([]);
	});

	// order.paid fires on every settled charge, including a partial payment on a split
	// order — this is the guard that used to live inline at each mirrorOrder call site.
	it("does not mirror a partially paid order", async () => {
		h.order = { order_status: PARTIALLY_PAID };
		const result = await onTrigger(eventContext("order.paid", { orderId: 1 }));
		expect(h.mirrorCalls).toEqual([]);
		expect(result).toEqual([]);
	});

	it("retracts a canceled order unconditionally", async () => {
		const result = await onTrigger(eventContext("order.canceled", { orderId: 1 }));
		expect(h.retractCalls).toEqual([1]);
		expect(result).toEqual([]);
	});

	it("surfaces a mirror failure as a warning alert", async () => {
		h.order = { order_status: PAID };
		h.mirrorError = new Error("Square API down");
		const result = await onTrigger(eventContext("order.paid", { orderId: 1 }));
		expect(result).toEqual([
			{
				severity: "warning",
				skillData: { orderId: 1, eventName: "order.paid", errors: ["Square API down"] },
			},
		]);
	});

	it("surfaces a retract failure as a warning alert", async () => {
		h.retractError = new Error("network error");
		const result = await onTrigger(eventContext("order.canceled", { orderId: 1 }));
		expect(result).toEqual([
			{
				severity: "warning",
				skillData: { orderId: 1, eventName: "order.canceled", errors: ["network error"] },
			},
		]);
	});
});
