import { createBackendSupabase } from "../../supabase";
import { getSubscribedCustomerIds } from "./marketingConsent";

const supabase = createBackendSupabase("zorgo-backend-messaging");

export type TargetCustomer = {
	customerId: number;
	phoneNumber: string;
	allowMarketing: boolean;
};

/**
 * Returns every customer of a franchise who has a phone number AND active
 * SMS marketing consent. Per-customer strategy `evaluate()` is responsible
 * for deciding whether each candidate is a good fit (Regular, OneHit, etc.)
 * — groups are emergent from `CustomerBehaviorTraits`, not enumerated here.
 */
export async function listCandidateCustomers(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const { franchiseId } = params;

	const locationIds = await getFranchiseLocations(franchiseId);
	if (!locationIds.length) return [];

	const { data: customerRows, error } = await supabase
		.from("orders")
		.select("customer_id")
		.in("location_id", locationIds)
		.not("customer_id", "is", null);

	if (error) {
		console.error("[TARGETING] Failed to list candidate customers:", error);
		return [];
	}

	const customerIds = Array.from(
		new Set(
			(customerRows ?? [])
				.map((row) => row.customer_id)
				.filter((id): id is number => typeof id === "number"),
		),
	);

	return fetchCustomerDetails(franchiseId, customerIds);
}

export async function getFranchiseLocations(
	franchiseId: number,
): Promise<number[]> {
	const { data } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);
	return (data ?? []).map((l) => l.location_id);
}

export async function fetchCustomerDetails(
	franchiseId: number,
	customerIds: number[],
	supabaseClient = supabase,
): Promise<TargetCustomer[]> {
	if (customerIds.length === 0) return [];

	const { data, error } = await supabaseClient
		.from("customers")
		.select("customer_id, phone_number")
		.in("customer_id", customerIds)
		.not("phone_number", "is", null);

	if (error) {
		console.error("[TARGETING] Failed to fetch customer details:", error);
		return [];
	}

	let subscribedIds = new Set<number>();
	try {
		subscribedIds = await getSubscribedCustomerIds({
			franchiseId,
			channel: "sms",
			customerIds,
			supabaseClient,
		});
	} catch (consentError) {
		console.error(
			"[TARGETING] Failed to fetch marketing consent, treating all as opted out:",
			consentError,
		);
	}

	return (data ?? [])
		.map((row) => ({
			customerId: Number(row.customer_id),
			phoneNumber: String(row.phone_number),
			allowMarketing: subscribedIds.has(Number(row.customer_id)),
		}))
		.filter((c) => c.allowMarketing);
}
