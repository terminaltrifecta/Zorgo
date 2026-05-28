import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSupabaseFrom = vi.fn();

vi.mock("../../supabase", () => ({
	createBackendSupabase: () => ({
		from: (...args: unknown[]) => mockSupabaseFrom(...args),
	}),
}));

import { listCandidateCustomers } from "./targeting";

function mockTargetingQueries() {
	mockSupabaseFrom.mockImplementation((table: string) => {
		if (table === "marketing_consent") {
			return {
				select: () => ({
					eq: () => ({
						eq: () => ({
							eq: async () => ({
								data: [
									{
										customer_id: 101,
										customers: {
											first_name: "Ada",
											last_name: null,
											phone_number: "15550000001",
											email: null,
										},
									},
									{
										customer_id: 102,
										customers: {
											first_name: "Grace",
											last_name: "Hopper",
											phone_number: null,
											email: "grace@example.com",
										},
									},
								],
								error: null,
							}),
						}),
					}),
				}),
			};
		}

		throw new Error(`Unexpected table: ${table}`);
	});
}

function mockNumericPhoneQueries() {
	mockSupabaseFrom.mockImplementation((table: string) => {
		if (table === "marketing_consent") {
			return {
				select: () => ({
					eq: () => ({
						eq: () => ({
							eq: async () => ({
								data: [
									{
										customer_id: 201,
										customers: {
											first_name: "Num",
											last_name: null,
											phone_number: 15550000001,
											email: null,
										},
									},
								],
								error: null,
							}),
						}),
					}),
				}),
			};
		}

		throw new Error(`Unexpected table: ${table}`);
	});
}

describe("listCandidateCustomers", () => {
	beforeEach(() => {
		mockSupabaseFrom.mockReset();
	});

	it("returns franchise customers with sms marketing status", async () => {
		mockTargetingQueries();

		const customers = await listCandidateCustomers({ franchiseId: 9 });

		expect(customers).toEqual([
			{
				customer_id: 101,
				first_name: "Ada",
				last_name: null,
				phone: "15550000001",
				email: null,
				allow_marketing: true,
			},
		]);
	});

	it("treats numeric phone_number as usable", async () => {
		mockNumericPhoneQueries();

		const customers = await listCandidateCustomers({ franchiseId: 9 });

		expect(customers).toEqual([
			{
				customer_id: 201,
				first_name: "Num",
				last_name: null,
				phone: "15550000001",
				email: null,
				allow_marketing: true,
			},
		]);
	});
});
