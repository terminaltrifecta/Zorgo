import { describe, expect, it, beforeEach } from "vitest";
import { verify, parse } from "./webhook";

// Known-answer vector from Square's docs (step3validate).
const KEY = "asdf1234";
const URL = "https://example.com/webhook";
const BODY = '{"hello":"world"}';
const SIG = "2kRE5qRU2tR+tBGlDwMEw2avJ7QM4ikPYD/PJ3bd9Og=";

describe("square webhook verify", () => {
	beforeEach(() => {
		process.env.SQUARE_WEBHOOK_SIGNATURE_KEY = KEY;
		process.env.SQUARE_WEBHOOK_URL = URL;
	});

	it("accepts Square's documented signature", () => {
		expect(verify(BODY, SIG)).toBe(true);
	});

	it("rejects a tampered body", () => {
		expect(verify('{"hello":"mars"}', SIG)).toBe(false);
	});

	it("rejects when unconfigured", () => {
		delete process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
		expect(verify(BODY, SIG)).toBe(false);
	});
});

describe("square webhook parse", () => {
	const event = (states: string[]) =>
		JSON.stringify({
			type: "order.fulfillment.updated",
			data: {
				object: {
					order_fulfillment_updated: {
						order_id: "SQ_ORDER_1",
						fulfillment_update: states.map((new_state) => ({ new_state })),
					},
				},
			},
		});

	it("maps PREPARED/COMPLETED → complete", () => {
		expect(parse(event(["PREPARED"]))).toEqual({ externalOrderId: "SQ_ORDER_1", action: "complete" });
		expect(parse(event(["COMPLETED"]))).toEqual({ externalOrderId: "SQ_ORDER_1", action: "complete" });
	});

	it("maps CANCELED → cancel, taking precedence", () => {
		expect(parse(event(["PREPARED", "CANCELED"]))).toEqual({ externalOrderId: "SQ_ORDER_1", action: "cancel" });
	});

	it("ignores intermediate states and other event types", () => {
		expect(parse(event(["RESERVED"]))).toBeNull();
		expect(parse(JSON.stringify({ type: "order.created" }))).toBeNull();
		expect(parse("not json")).toBeNull();
	});
});
