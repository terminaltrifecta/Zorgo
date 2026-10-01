import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@stripe/stripe-js", () => ({ loadStripe: vi.fn(async () => null) }));
vi.mock("../utils/api", () => ({ apiFetch: vi.fn() }));

import PaymentStore from "./PaymentStore";
import { CartStore, LocationStore } from "./";
import { apiFetch } from "../utils/api";
import { loadStripe } from "@stripe/stripe-js";
import { ORDER_STORE_CONSTANTS } from "../constants";

const location = { location_id: 1 } as never;

function arm(secret: string) {
	vi.mocked(apiFetch).mockImplementation(async (path: string) =>
		({
			ok: true,
			json: async () =>
				path === "/create-order"
					? { orderId: 7 }
					: { clientSecret: secret, amount: 500, type: "payment_intent" },
		}) as never,
	);
}

beforeEach(() => {
	vi.mocked(apiFetch).mockReset();
	PaymentStore.getState().reset();
	LocationStore.setState({ selectedLocation: null } as never);
	CartStore.setState({
		workingOrder: { items: [{ item_id: 1 }] },
		selectedTip: 0,
	} as never);
});

describe("beginCheckout", () => {
	it("stays retryable after failing validation", async () => {
		await expect(PaymentStore.getState().beginCheckout()).rejects.toThrow(
			"Cannot start checkout without a selected location",
		);

		// The bug: the in-flight flag was set outside try/finally, so this second
		// call returned silently forever and the UI hung with no error.
		expect(PaymentStore.getState().isLoading).toBe(false);
		expect(PaymentStore.getState().error).toMatch(/selected location/);

		LocationStore.setState({ selectedLocation: location } as never);
		arm("cs_retry");
		await PaymentStore.getState().beginCheckout();

		expect(PaymentStore.getState().clientSecret).toBe("cs_retry");
		expect(PaymentStore.getState().error).toBeNull();
	});

	it("stays retryable after the payment intent call fails", async () => {
		LocationStore.setState({ selectedLocation: location } as never);
		vi.mocked(apiFetch).mockImplementation(async (path: string) =>
			({
				ok: path === "/create-order",
				json: async () =>
					path === "/create-order" ? { orderId: 7 } : { error: "Order not found" },
			}) as never,
		);

		await expect(PaymentStore.getState().beginCheckout()).rejects.toThrow("Order not found");
		expect(PaymentStore.getState().isLoading).toBe(false);

		arm("cs_second");
		await PaymentStore.getState().beginCheckout();
		expect(PaymentStore.getState().clientSecret).toBe("cs_second");
	});

	it("still lands the in-flight result when isLoading is cleared mid-flight", async () => {
		LocationStore.setState({ selectedLocation: location } as never);
		let releaseOrder!: () => void;
		const orderGate = new Promise<void>((resolve) => {
			releaseOrder = resolve;
		});
		vi.mocked(apiFetch).mockImplementation(async (path: string) => {
			if (path === "/create-order") await orderGate;
			return {
				ok: true,
				json: async () =>
					path === "/create-order"
						? { orderId: 7 }
						: { clientSecret: "cs_inflight", amount: 500, type: "payment_intent" },
			} as never;
		});

		const first = PaymentStore.getState().beginCheckout();

		// What PaymentPage's mount effect used to do on a StrictMode remount. The module-level
		// latch survives it, so this second call is dropped — the first must still finish.
		PaymentStore.setState({ isLoading: false });
		await PaymentStore.getState().beginCheckout();

		releaseOrder();
		await first;

		expect(PaymentStore.getState().clientSecret).toBe("cs_inflight");
		expect(PaymentStore.getState().isLoading).toBe(false);
		expect(
			vi.mocked(apiFetch).mock.calls.filter((c) => c[0] === "/create-order"),
		).toHaveLength(1);
	});

	it("reuses the existing order id instead of creating a second order", async () => {
		LocationStore.setState({ selectedLocation: location } as never);
		arm("cs_a");
		await PaymentStore.getState().beginCheckout();

		PaymentStore.setState({ clientSecret: null, isLoading: false });
		arm("cs_b");
		await PaymentStore.getState().beginCheckout();

		const created = vi.mocked(apiFetch).mock.calls.filter((c) => c[0] === "/create-order");
		expect(created).toHaveLength(1);
	});

	it("reuses the outstanding client secret instead of minting a second PaymentIntent", async () => {
		LocationStore.setState({ selectedLocation: location } as never);
		arm("cs_a");
		await PaymentStore.getState().beginCheckout();

		// Same order, clientSecret never cleared — e.g. the customer got bounced back
		// to details because Stripe.js hadn't loaded, then retried.
		arm("cs_b");
		await PaymentStore.getState().beginCheckout();

		expect(PaymentStore.getState().clientSecret).toBe("cs_a");
		expect(
			vi.mocked(apiFetch).mock.calls.filter((c) => c[0] === "/create-payment-intent"),
		).toHaveLength(1);
		expect(PaymentStore.getState().isLoading).toBe(false);
		expect(PaymentStore.getState().error).toBeNull();
	});

	it("blocks checkout when the location is force-closed", async () => {
		LocationStore.setState({
			selectedLocation: { ...location, force_close: true, name: "Test Shop" },
		} as never);

		await expect(PaymentStore.getState().beginCheckout()).rejects.toThrow(
			"isn't accepting orders",
		);
		expect(PaymentStore.getState().isLoading).toBe(false);
		expect(vi.mocked(apiFetch)).not.toHaveBeenCalled();
	});

	it("blocks a delivery checkout while the location has delivery paused", async () => {
		LocationStore.setState({
			selectedLocation: { ...location, delivery_paused: true, name: "Test Shop" },
		} as never);
		CartStore.setState({
			workingOrder: { items: [{ item_id: 1 }], type_id: ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY },
		} as never);

		await expect(PaymentStore.getState().beginCheckout()).rejects.toThrow(
			"isn't taking delivery orders",
		);
		expect(vi.mocked(apiFetch)).not.toHaveBeenCalled();
	});

	it("lets a pickup checkout through while delivery is paused", async () => {
		LocationStore.setState({
			selectedLocation: { ...location, delivery_paused: true, name: "Test Shop" },
		} as never);
		CartStore.setState({
			workingOrder: { items: [{ item_id: 1 }], type_id: ORDER_STORE_CONSTANTS.ORDER_TYPE.TAKEOUT },
		} as never);
		arm("cs_pickup");

		await PaymentStore.getState().beginCheckout();
		expect(PaymentStore.getState().clientSecret).toBe("cs_pickup");
	});
});

describe("start", () => {
	const loaded = () => vi.mocked(loadStripe).mock.calls.at(-1)!;

	beforeEach(() => {
		vi.mocked(loadStripe).mockClear();
		process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY = "pk_test_x";
		delete process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_OVERRIDE;
	});

	it("scopes Stripe.js to the location's account", async () => {
		LocationStore.setState({
			selectedLocation: { ...location, stripe_account_id: "acct_live" },
		} as never);

		await PaymentStore.getState().start();

		expect(loaded()[1]).toEqual({ stripeAccount: "acct_live" });
	});

	// Both halves must name the same account or Stripe rejects the intent as cross-account.
	it("prefers the override so it matches the account the backend minted the intent on", async () => {
		process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_OVERRIDE = "acct_test";
		LocationStore.setState({
			selectedLocation: { ...location, stripe_account_id: "acct_live" },
		} as never);

		await PaymentStore.getState().start();

		expect(loaded()[1]).toEqual({ stripeAccount: "acct_test" });
	});

	it("does not load Stripe when neither is set", async () => {
		LocationStore.setState({ selectedLocation: { ...location } } as never);

		await PaymentStore.getState().start();

		expect(loadStripe).not.toHaveBeenCalled();
	});

	// A flaky connection or a blocked script can reject loadStripe outright, not just
	// resolve null. Uncaught, that's a dangling promise from the `void start()` call
	// in boot.ts — `stripe` just never gets set, silently, same as any other failure.
	it("survives loadStripe rejecting instead of resolving null", async () => {
		vi.mocked(loadStripe).mockRejectedValueOnce(new Error("network error"));
		LocationStore.setState({
			selectedLocation: { ...location, stripe_account_id: "acct_live" },
		} as never);

		await expect(PaymentStore.getState().start()).resolves.toBeUndefined();
		expect(PaymentStore.getState().stripe).toBeUndefined();
	});
});
