import { describe, expect, it } from "vitest";
import { ContactConfig, resolveContactSlot, type FranchiseFeatureConfig } from "./franchiseFeatureConfigs";

const config = (raw: unknown): FranchiseFeatureConfig<"contact"> => ContactConfig.parse(raw);

describe("resolveContactSlot", () => {
	it("resolves a built-in category even with no config row at all", () => {
		expect(resolveContactSlot("careers", null)).toEqual({ key: "careers", kind: "capability" });
		expect(resolveContactSlot("questions", null)).toEqual({ key: "questions", kind: "capability" });
	});

	it("lets a franchise disable a built-in category", () => {
		const cfg = config({ forms: [{ key: "careers", enabled: false }] });
		expect(resolveContactSlot("careers", cfg)).toBeNull();
		expect(resolveContactSlot("questions", cfg)).toEqual({ key: "questions", kind: "capability" });
	});

	it("resolves a configured custom slot to its inbox and label", () => {
		const cfg = config({ forms: [{ key: "food_truck", enabled: true, email: "trucks@example.com", label: "Food Truck" }] });
		expect(resolveContactSlot("food_truck", cfg)).toEqual({
			key: "food_truck",
			kind: "custom",
			email: "trucks@example.com",
			label: "Food Truck",
		});
	});

	it("treats an unconfigured custom key as no slot", () => {
		expect(resolveContactSlot("food_truck", null)).toBeNull();
		expect(resolveContactSlot("food_truck", config({ forms: [] }))).toBeNull();
	});

	it("treats a custom slot with no email as no slot even when present and enabled", () => {
		const cfg = config({ forms: [{ key: "food_truck", enabled: true }] });
		expect(resolveContactSlot("food_truck", cfg)).toBeNull();
	});

	it("respects an explicit disable on a custom slot", () => {
		const cfg = config({ forms: [{ key: "food_truck", enabled: false, email: "trucks@example.com" }] });
		expect(resolveContactSlot("food_truck", cfg)).toBeNull();
	});
});
