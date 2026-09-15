import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { AppEnv } from "../middleware/auth";

process.env.STRIPE_SECRET_KEY = "sk_test_x";
process.env.WEBHOOK_SECRET = "whsec_test";

// Signature verification isn't what's under test here — constructEvent just parses
// the body straight through so each test can post a plain event object.
const constructEvent = vi.fn((body: Buffer) => JSON.parse(body.toString()));
vi.mock("stripe", () => ({
	default: vi.fn().mockImplementation(() => ({
		webhooks: { constructEvent },
		paymentIntents: { retrieve: vi.fn() },
	})),
}));

const updateCharge = vi.fn();
vi.mock("../../lib/utils", () => ({
	updateCharge,
	updateChargeStatus: vi.fn(),
	updateOrderPaymentStatus: vi.fn(),
}));

const chargeRow = vi.hoisted(() => ({ current: null as { charge_status: number } | null }));
vi.mock("../../lib/clients", () => ({
	supabase: {
		from: vi.fn(() => ({
			select: vi.fn(() => ({
				eq: vi.fn(() => ({
					single: vi.fn(async () => ({ data: chargeRow.current })),
				})),
			})),
		})),
	},
}));

vi.mock("../../lib/locations", () => ({ franchiseOfLocation: vi.fn(async () => null) }));
vi.mock("../inventory/deduction", () => ({ deductInventoryForCompletedOrder: vi.fn() }));
vi.mock("@zorgo/backend/orders/fetch", () => ({ fetchOrder: vi.fn(async () => null) }));
vi.mock("@zorgo/backend/log", () => ({
	createBackendLog: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
	order: { paid: "order.paid", completed: "order.completed" },
}));
vi.mock("../server", () => ({
	log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
	event: { info: vi.fn(), error: vi.fn() },
}));

const webhookRoute = (await import("./webhook")).default;
const app = new Hono<AppEnv>();
app.route("/webhook", webhookRoute);

function post(event: unknown) {
	return app.request("/webhook", {
		method: "POST",
		headers: { "stripe-signature": "t=1,v1=fake" },
		body: JSON.stringify(event),
	});
}

beforeEach(() => {
	updateCharge.mockReset();
	chargeRow.current = null;
});

describe("payment_intent.payment_failed", () => {
	it("marks the pending charge failed", async () => {
		chargeRow.current = { charge_status: 2 };

		const res = await post({
			type: "payment_intent.payment_failed",
			data: { object: { metadata: { charge_id: "42" } } },
		});

		expect(res.status).toBe(200);
		expect(updateCharge).toHaveBeenCalledWith(42, { charge_status: 6 });
	});

	// A later, successful retry's webhook can race a stale failure event for an
	// earlier attempt on the same order — the completed charge must win either way.
	it("does not clobber a charge a later attempt already completed", async () => {
		chargeRow.current = { charge_status: 1 };

		await post({
			type: "payment_intent.payment_failed",
			data: { object: { metadata: { charge_id: "42" } } },
		});

		expect(updateCharge).not.toHaveBeenCalled();
	});

	it("no-ops when the intent carries no charge_id metadata", async () => {
		const res = await post({
			type: "payment_intent.payment_failed",
			data: { object: { metadata: {} } },
		});

		expect(res.status).toBe(200);
		expect(updateCharge).not.toHaveBeenCalled();
	});
});

describe("setup_intent.setup_failed", () => {
	it("marks the pending charge failed", async () => {
		chargeRow.current = { charge_status: 2 };

		await post({
			type: "setup_intent.setup_failed",
			data: { object: { metadata: { charge_id: "7" } } },
		});

		expect(updateCharge).toHaveBeenCalledWith(7, { charge_status: 6 });
	});
});
