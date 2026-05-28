import { supabase } from "../../lib/clients";

export type StockStatus = "green" | "yellow" | "red";

export interface ComfortableLevel {
	level: number | null;
	restockCount: number;
	alertThreshold: number | null;
}

const ALERT_FRACTION = 0.2;

function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0
		? (sorted[mid - 1] + sorted[mid]) / 2
		: sorted[mid];
}

export async function getComfortableLevel(
	referenceType: string,
	referenceId: number,
): Promise<ComfortableLevel> {
	const { data: restocks, error } = await supabase
		.from("inventory_transactions")
		.select("current_stock")
		.eq("reference_type", referenceType)
		.eq("reference_id", referenceId)
		.in("transaction_type", ["supplier_delivery", "manual_restock"])
		.order("created_at", { ascending: true });

	if (error) {
		console.error("[INVENTORY] Comfortable level query error:", error);
		return { level: null, restockCount: 0, alertThreshold: null };
	}

	const peaks = (restocks || []).map((r) => r.current_stock as number);

	if (peaks.length === 0) {
		return { level: null, restockCount: 0, alertThreshold: null };
	}

	const level = peaks.length >= 3 ? median(peaks) : peaks[peaks.length - 1];

	return {
		level,
		restockCount: peaks.length,
		alertThreshold: level * ALERT_FRACTION,
	};
}

export async function getComfortableLevelsForLocation(
	locationId: number,
): Promise<Map<string, ComfortableLevel>> {
	const { data: restocks, error } = await supabase
		.from("inventory_transactions")
		.select("reference_type, reference_id, current_stock, created_at")
		.eq("location_id", locationId)
		.in("transaction_type", ["supplier_delivery", "manual_restock"])
		.order("created_at", { ascending: true });

	const result = new Map<string, ComfortableLevel>();

	if (error) {
		console.error("[INVENTORY] Batch comfortable level query error:", error);
		return result;
	}

	const grouped = new Map<string, number[]>();
	for (const row of restocks || []) {
		const key = `${row.reference_type}:${row.reference_id}`;
		const arr = grouped.get(key);
		if (arr) {
			arr.push(row.current_stock as number);
		} else {
			grouped.set(key, [row.current_stock as number]);
		}
	}

	for (const [key, peaks] of grouped) {
		const level = peaks.length >= 3 ? median(peaks) : peaks[peaks.length - 1];
		result.set(key, {
			level,
			restockCount: peaks.length,
			alertThreshold: level * ALERT_FRACTION,
		});
	}

	return result;
}

export function getStockStatus(
	currentStock: number,
	comfortableLevel: ComfortableLevel,
	manualThreshold?: number | null,
): StockStatus {
	const threshold = manualThreshold ?? comfortableLevel.alertThreshold;

	if (threshold == null || threshold <= 0) return "green";
	if (currentStock <= threshold) return "red";
	if (currentStock <= threshold * 2) return "yellow";
	return "green";
}
