import { describe, expect, it, vi } from "vitest";

vi.mock("../../supabase", () => ({
	createBackendSupabase: () => ({
		from: () => {
			throw new Error("Unexpected default supabase usage in test");
		},
	}),
}));
import {
	subscribeCustomerFromCheckout,
	unsubscribeCustomerFromSms,
} from "./marketingConsent";

function makeSupabaseClient(existingRows: Array<{ channel: string; consented_at?: string | null }> = []) {
	let upsertedRows: Record<string, unknown>[] = [];
	let upsertOptions: Record<string, unknown> | undefined;

	const query = {
		select: () => ({
			eq: () => ({
				eq: () => ({
					in: async () => ({
						data: existingRows,
						error: null,
					}),
				}),
			}),
		}),
		upsert: async (rows: Record<string, unknown>[], options: Record<string, unknown>) => {
			upsertedRows = rows;
			upsertOptions = options;
			return { error: null };
		},
	};

	return {
		client: {
			from: () => query,
		},
		getUpsertedRows: () => upsertedRows,
		getUpsertOptions: () => upsertOptions,
	};
}

describe("marketingConsent service", () => {
	it("subscribes both sms and email when checkout opt-in is checked", async () => {
		const supabaseMock = makeSupabaseClient();

		await subscribeCustomerFromCheckout({
			franchiseId: 12,
			customerId: 34,
			supabaseClient: supabaseMock.client as never,
		});

		const rows = supabaseMock.getUpsertedRows();
		expect(rows).toHaveLength(2);
		expect(rows.map((row) => row.channel)).toEqual(["sms", "email"]);
		expect(rows.map((row) => row.status)).toEqual([
			"subscribed",
			"subscribed",
		]);
		expect(rows.every((row) => row.consent_source === "checkout_checkbox")).toBe(
			true,
		);
		expect(rows.every((row) => row.consented_at)).toBe(true);
		expect(rows.every((row) => row.revoked_at === null)).toBe(true);
		expect(supabaseMock.getUpsertOptions()).toEqual({
			onConflict: "franchise_id,customer_id,channel",
		});
	});

	it("twilio stop only revokes sms consent", async () => {
		const supabaseMock = makeSupabaseClient([
			{ channel: "sms", consented_at: "2024-01-01T00:00:00.000Z" },
			{ channel: "email", consented_at: "2024-01-02T00:00:00.000Z" },
		]);

		await unsubscribeCustomerFromSms({
			franchiseId: 12,
			customerId: 34,
			consentSource: "twilio_stop",
			supabaseClient: supabaseMock.client as never,
		});

		const rows = supabaseMock.getUpsertedRows();
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({
			franchise_id: 12,
			customer_id: 34,
			channel: "sms",
			status: "unsubscribed",
			consent_source: "twilio_stop",
			consented_at: "2024-01-01T00:00:00.000Z",
		});
		expect(rows[0].revoked_at).toBeTruthy();
	});
});
