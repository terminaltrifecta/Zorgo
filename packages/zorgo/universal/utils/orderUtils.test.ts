import { describe, expect, it } from "vitest";
import type { Order } from "../interfaces";
import { orderRef } from "./orderUtils";

describe("orderRef", () => {
	it("prefers the human-facing code", () => {
		expect(orderRef({ order_id: 42, order_code: "A42" } as Order)).toBe("A42");
	});

	it("falls back to the id as a string when there is no code", () => {
		expect(orderRef({ order_id: 42 } as Order)).toBe("42");
	});

	it("does not treat an empty code as absent — a blank code is a data bug, not a fallback", () => {
		expect(orderRef({ order_id: 42, order_code: "" } as Order)).toBe("");
	});
});
