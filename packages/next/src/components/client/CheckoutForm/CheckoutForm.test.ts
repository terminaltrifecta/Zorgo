import { describe, expect, it } from "vitest";
import { resolveOrderViewHref } from "./CheckoutForm";

describe("resolveOrderViewHref", () => {
	it("points at the scaffold's order page when both id and token survived the redirect", () => {
		expect(resolveOrderViewHref(4417, "tok abc/=")).toBe("/order/4417?token=tok%20abc%2F%3D");
	});

	it("falls back to null (Back home) when the mint failed and there's no token", () => {
		expect(resolveOrderViewHref(4417, undefined)).toBeNull();
	});

	it("falls back to null when there's no order id either", () => {
		expect(resolveOrderViewHref(undefined, undefined)).toBeNull();
	});
});
