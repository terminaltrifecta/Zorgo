import { describe, expect, it, vi } from "vitest";

// featureConfig.ts imports the service-role client (ZOR-421); these tests only
// exercise the pure strip and the schema, so don't make them need real env.
vi.mock("./clients", () => ({ supabase: {}, resend: {} }));
import {
    CateringConfig,
    FoodTruckConfig,
} from "@zorgo/universal/franchiseFeatureConfigs";
import { publicCateringConfig } from "./featureConfig";

describe("publicCateringConfig", () => {
    // The whole point of this function. If it ever stops holding, staff addresses
    // ship in a public JS bundle.
    it("drops notification_emails from a full row", () => {
        const parsed = CateringConfig.parse({
            does_cater: true,
            minimum_notice_hours: 12,
            minimum_people_required: 10,
            minimum_price: 10000,
            preferred_time: "13:15:00",
            notification_emails: [{ email: "paul@example.com", location_id: null }],
        });

        const pub = publicCateringConfig(parsed);

        expect(pub).toEqual({
            does_cater: true,
            minimum_notice_hours: 12,
            minimum_people_required: 10,
            minimum_price: 10000,
            preferred_time: "13:15:00",
            sections: null,
        });
        expect(JSON.stringify(pub)).not.toContain("example.com");
    });

    // The legacy singular key is folded into the array by CateringConfig's
    // preprocess, so it must not survive as its own field either.
    it("drops the legacy singular notification_email", () => {
        const parsed = CateringConfig.parse({
            does_cater: true,
            notification_email: "legacy@example.com",
        });

        expect(parsed.notification_emails).toHaveLength(1);
        expect(JSON.stringify(publicCateringConfig(parsed))).not.toContain("legacy");
    });

    it("nulls absent keys rather than omitting them", () => {
        // franchise 15 had no preferred_time until ZOR-409; a site reading an
        // absent key should see null, not undefined-shaped JSON.
        const pub = publicCateringConfig(CateringConfig.parse({ does_cater: true }));
        expect(pub).toHaveProperty("preferred_time", null);
    });
});

describe("FoodTruckConfig", () => {
    const valid = {
        base_price_per_person_cents: 1600,
        default_service_hours: 3,
        additional_hour_rate_cents: 15000,
        service_fee_percent: 15,
        sales_tax_percent: 6,
        minimum_booking_fee_cents: 200000,
        date_hold_deposit_cents: 35000,
        add_ons: [{ key: "greek_fries", label: "Greek Fries", price_per_person_cents: 200 }],
    };

    it("parses franchise 15's shape", () => {
        expect(FoodTruckConfig.parse(valid).add_ons[0].key).toBe("greek_fries");
    });

    // A hole in a money field must throw, not default to zero — see the schema's
    // comment about why this config is required where the others are nullish.
    it("throws on a missing price field instead of defaulting", () => {
        const { base_price_per_person_cents, ...hole } = valid;
        expect(() => FoodTruckConfig.parse(hole)).toThrow();
    });

    it("rejects duplicate add-on keys", () => {
        expect(() =>
            FoodTruckConfig.parse({
                ...valid,
                add_ons: [...valid.add_ons, { ...valid.add_ons[0], label: "Fries again" }],
            }),
        ).toThrow();
    });
});
