import { supabase } from "../../lib/clients";

export interface ConfidenceResult {
	score: number | null;
	verified: boolean;
	correctionCount: number;
}

const MIN_CORRECTIONS = 5;
const VERIFICATION_THRESHOLD = 0.7;

const ANCHOR_TYPES = ["supplier_delivery", "manual_restock", "manual_correction"];
const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];

function computeFromErrors(errors: number[]): ConfidenceResult {
	if (errors.length === 0) {
		return { score: null, verified: false, correctionCount: 0 };
	}

	const absErrors = errors.map(Math.abs);
	const mean = absErrors.reduce((sum, e) => sum + e, 0) / absErrors.length;

	if (mean === 0) {
		return { score: 1, verified: errors.length >= MIN_CORRECTIONS, correctionCount: errors.length };
	}

	const variance = absErrors.reduce((sum, e) => sum + (e - mean) ** 2, 0) / absErrors.length;
	const stdDev = Math.sqrt(variance);
	const score = Math.max(0, Math.min(1, 1 - stdDev / mean));

	return {
		score,
		verified: errors.length >= MIN_CORRECTIONS && score >= VERIFICATION_THRESHOLD,
		correctionCount: errors.length,
	};
}

interface Transaction {
	transaction_type: string;
	quantity_change: number;
	current_stock: number;
	created_at: string;
}

function extractErrors(transactions: Transaction[]): number[] {
	const errors: number[] = [];
	let anchorStock: number | null = null;
	let predictedUsage = 0;

	for (const tx of transactions) {
		if (ANCHOR_TYPES.includes(tx.transaction_type)) {
			if (anchorStock !== null) {
				const endStock = RESTOCK_TYPES.includes(tx.transaction_type)
					? tx.current_stock - tx.quantity_change
					: tx.current_stock;
				const actualUsage = anchorStock - endStock;
				if (predictedUsage !== 0 || actualUsage !== 0) {
					errors.push(predictedUsage - actualUsage);
				}
			}
			anchorStock = tx.current_stock;
			predictedUsage = 0;
		} else if (tx.transaction_type === "order_deduction") {
			predictedUsage += Math.abs(tx.quantity_change);
		}
	}

	return errors;
}

export async function computeConfidence(
	referenceType: string,
	referenceId: number,
): Promise<ConfidenceResult> {
	const { data: transactions, error } = await supabase
		.from("inventory_transactions")
		.select("transaction_type, quantity_change, current_stock, created_at")
		.eq("reference_type", referenceType)
		.eq("reference_id", referenceId)
		.in("transaction_type", [...ANCHOR_TYPES, "order_deduction"])
		.order("created_at", { ascending: true });

	if (error) {
		console.error("[INVENTORY] Confidence query error:", error);
		return { score: null, verified: false, correctionCount: 0 };
	}

	return computeFromErrors(extractErrors(transactions || []));
}

export async function computeConfidenceForLocation(
	locationId: number,
): Promise<Map<string, ConfidenceResult>> {
	const { data: transactions, error } = await supabase
		.from("inventory_transactions")
		.select("reference_type, reference_id, transaction_type, quantity_change, current_stock, created_at")
		.eq("location_id", locationId)
		.in("transaction_type", [...ANCHOR_TYPES, "order_deduction"])
		.order("created_at", { ascending: true });

	const result = new Map<string, ConfidenceResult>();

	if (error) {
		console.error("[INVENTORY] Batch confidence query error:", error);
		return result;
	}

	const grouped = new Map<string, Transaction[]>();
	for (const tx of transactions || []) {
		const key = `${tx.reference_type}:${tx.reference_id}`;
		const arr = grouped.get(key);
		if (arr) {
			arr.push(tx);
		} else {
			grouped.set(key, [tx]);
		}
	}

	for (const [key, txs] of grouped) {
		result.set(key, computeFromErrors(extractErrors(txs)));
	}

	return result;
}
