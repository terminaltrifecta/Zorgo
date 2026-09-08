import { describe, expect, it } from "vitest";
import {
	CateringBulkDiscountConfig,
	CateringConfig,
	ContactConfig,
	ReceiptsConfig,
	resolveContactSlot,
	type FranchiseFeatureConfig,
} from "./franchiseFeatureConfigs";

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

describe("CateringConfig", () => {
	it("parses preferred_time in HH:mm:ss", () => {
		expect(CateringConfig.parse({ preferred_time: "13:15:00" })).toMatchObject({
			preferred_time: "13:15:00",
		});
	});

	it("rejects a malformed preferred_time", () => {
		expect(() => CateringConfig.parse({ preferred_time: "1:15pm" })).toThrow();
		expect(() => CateringConfig.parse({ preferred_time: "13:15" })).toThrow();
		expect(() => CateringConfig.parse({ preferred_time: "25:00:00" })).toThrow();
	});

	it("allows preferred_time to be absent", () => {
		expect(CateringConfig.parse({}).preferred_time).toBeUndefined();
	});

	it("folds the legacy notification_email into notification_emails", () => {
		const parsed = CateringConfig.parse({ notification_email: "old@example.com" });
		expect(parsed.notification_emails).toEqual([{ email: "old@example.com", location_id: null }]);
	});

	it("leaves the current notification_emails shape untouched", () => {
		const parsed = CateringConfig.parse({
			notification_emails: [{ email: "new@example.com", location_id: 5 }],
		});
		expect(parsed.notification_emails).toEqual([{ email: "new@example.com", location_id: 5 }]);
	});

	it("prefers notification_emails when both the legacy and current shape are present", () => {
		const parsed = CateringConfig.parse({
			notification_email: "old@example.com",
			notification_emails: [{ email: "new@example.com", location_id: null }],
		});
		expect(parsed.notification_emails).toEqual([{ email: "new@example.com", location_id: null }]);
	});
});

describe("CateringBulkDiscountConfig", () => {
	it("round-trips the shape actually stored for franchise 15", () => {
		const parsed = CateringBulkDiscountConfig.parse({
			is_active: true,
			full_discount_at: 70,
			maximum_percent_off: 0.1,
		});
		expect(parsed).toEqual({ is_active: true, full_discount_at: 70, maximum_percent_off: 0.1 });
	});

	it("rejects a percent off outside 0-1", () => {
		expect(() => CateringBulkDiscountConfig.parse({ maximum_percent_off: 1.5 })).toThrow();
	});
});

describe("ReceiptsConfig", () => {
	it("allows languages to be absent (English only)", () => {
		expect(ReceiptsConfig.parse({}).languages).toBeUndefined();
	});

	it("parses a list of locale codes", () => {
		expect(ReceiptsConfig.parse({ languages: ["en", "ar"] }).languages).toEqual(["en", "ar"]);
	});

	it("rejects an empty-string locale code", () => {
		expect(() => ReceiptsConfig.parse({ languages: [""] })).toThrow();
	});
});
