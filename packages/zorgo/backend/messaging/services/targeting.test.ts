import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetSubscribedCustomerIds = vi.fn();

vi.mock("../../supabase", () => ({
	createBackendSupabase: () => ({
		from: () => {
			throw new Error("Unexpected default supabase usage in test");
		},
	}),
}));

vi.mock("./marketingConsent", () => ({
	getSubscribedCustomerIds: (...args: unknown[]) =>
		mockGetSubscribedCustomerIds(...args),
}));

import { fetchCustomerDetails } from "./targeting";

function makeSupabaseClient(rows: Array<{ customer_id: number; phone_number: string }>) {
	return {
		from: () => ({
			select: () => ({
				in: () => ({
					not: async () => ({
						data: rows,
						error: null,
					}),
				}),
			}),
		}),
	};
}

describe("fetchCustomerDetails", () => {
	beforeEach(() => {
		mockGetSubscribedCustomerIds.mockReset();
	});

	it("marks only sms-subscribed customers as marketing eligible", async () => {
		mockGetSubscribedCustomerIds.mockResolvedValue(new Set([101]));

		const customers = await fetchCustomerDetails(
			9,
			[101, 202],
			makeSupabaseClient([
				{ customer_id: 101, phone_number: "15550000001" },
				{ customer_id: 202, phone_number: "15550000002" },
			]) as never,
		);

		expect(customers).toEqual([
			{
				customerId: 101,
				phoneNumber: "15550000001",
				allowMarketing: true,
			},
			{
				customerId: 202,
				phoneNumber: "15550000002",
				allowMarketing: false,
			},
		]);
		expect(mockGetSubscribedCustomerIds).toHaveBeenCalledWith({
			franchiseId: 9,
			channel: "sms",
			customerIds: [101, 202],
			supabaseClient: expect.any(Object),
		});
	});
});
