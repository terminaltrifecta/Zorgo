import { subMonths } from "date-fns";
import type { TargetGroup } from "@zorgo/universal";
import { TargetGroupSchema } from "@zorgo/universal";
import { supabase } from "../../../lib/clients";
import {
	REGULARS_MIN_ORDERS,
	REGULARS_LOOKBACK_MONTHS,
	BIG_BUYERS_MIN_AOV_CENTS,
} from "../config";

export type TargetCustomer = {
	customerId: number;
	phoneNumber: string;
	allowMarketing: boolean;
};

export async function getTargetCustomers(params: {
	franchiseId: number;
	targetGroup: TargetGroup;
}): Promise<TargetCustomer[]> {
	const { franchiseId } = params;
	const targetGroup = TargetGroupSchema.parse(params.targetGroup);

	switch (targetGroup) {
		case "Regulars":
			return regulars({ franchiseId });
		case "BigBuyers":
			return bigBuyers({ franchiseId });
		case "OneHitWonders":
			return oneHitWonders({ franchiseId });
		default:
			throw new Error(`Invalid target group: ${targetGroup}`);
	}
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

async function fetchCustomerDetails(
	customerIds: number[],
): Promise<TargetCustomer[]> {
	if (customerIds.length === 0) return [];

	const { data, error } = await supabase
		.from("customers")
		.select("customer_id, phone_number, allow_marketing")
		.in("customer_id", customerIds)
		.not("phone_number", "is", null);

	if (error) {
		console.error("[TARGETING] Failed to fetch customer details:", error);
		return [];
	}

	return (data ?? []).map((row) => ({
		customerId: Number(row.customer_id),
		phoneNumber: String(row.phone_number),
		allowMarketing: row.allow_marketing !== false,
	}));
}

async function regulars(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const cutoff = subMonths(new Date(), REGULARS_LOOKBACK_MONTHS).toISOString();

	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id")
		.in("location_id", locationIds)
		.gte("time_placed", cutoff);

	if (!orders?.length) return [];

	const counts = new Map<number, number>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		counts.set(cid, (counts.get(cid) || 0) + 1);
	}

	const eligibleIds: number[] = [];
	for (const [cid, count] of counts.entries()) {
		if (count >= REGULARS_MIN_ORDERS) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}

async function bigBuyers(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id, subtotal")
		.in("location_id", locationIds);

	if (!orders?.length) return [];

	const stats = new Map<number, { total: number; count: number }>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		const current = stats.get(cid) || { total: 0, count: 0 };
		current.total += Number(o.subtotal || 0);
		current.count += 1;
		stats.set(cid, current);
	}

	const eligibleIds: number[] = [];
	for (const [cid, stat] of stats.entries()) {
		const avgCents = stat.total / stat.count;
		if (avgCents > BIG_BUYERS_MIN_AOV_CENTS) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}

async function oneHitWonders(params: {
	franchiseId: number;
}): Promise<TargetCustomer[]> {
	const locationIds = await getFranchiseLocations(params.franchiseId);
	if (!locationIds.length) return [];

	const { data: orders } = await supabase
		.from("orders")
		.select("customer_id")
		.in("location_id", locationIds);

	if (!orders?.length) return [];

	const counts = new Map<number, number>();
	for (const o of orders) {
		const cid = o.customer_id;
		if (!cid) continue;
		counts.set(cid, (counts.get(cid) || 0) + 1);
	}

	const eligibleIds: number[] = [];
	for (const [cid, count] of counts.entries()) {
		if (count === 1) eligibleIds.push(cid);
	}

	return fetchCustomerDetails(eligibleIds);
}
