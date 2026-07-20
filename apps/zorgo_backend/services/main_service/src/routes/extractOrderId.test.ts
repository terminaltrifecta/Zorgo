import { describe, expect, it } from "vitest";
import { extractOrderId } from "./extractOrderId";

describe("extractOrderId", () => {
	it("reads orderId (camelCase)", () => {
		expect(extractOrderId({ orderId: 42 })).toBe(42);
	});

	it("reads order_id (snake_case)", () => {
		expect(extractOrderId({ order_id: 99 })).toBe(99);
	});

	it("prefers orderId when both are somehow present", () => {
		expect(extractOrderId({ orderId: 1, order_id: 2 })).toBe(1);
	});

	it("returns null when neither key is present", () => {
		expect(extractOrderId({ note: "hello" })).toBeNull();
	});
});
