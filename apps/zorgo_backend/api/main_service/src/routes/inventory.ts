import express from "express";
import { supabase } from "../../lib/clients";
import { enqueueServingSizeInit } from "../inventory/producer";
import { VECTOR_SIZE, slotIndex } from "../inventory/utils";
import {
	getComfortableLevelsForLocation,
	getStockStatus,
	type ComfortableLevel,
} from "../inventory/comfortableLevel";
import { computeConfidenceForLocation } from "../inventory/confidence";

const router = express.Router();

const MAX_RETRIES = 3;

async function readStock(referenceType: string, referenceId: number): Promise<number> {
	if (referenceType === "ingredient") {
		const { data, error } = await supabase
			.from("location_ingredients")
			.select("current_quantity")
			.eq("location_ingredient_id", referenceId)
			.single();
		if (error) throw new Error(`Failed to read ingredient stock: ${error.message}`);
		return data?.current_quantity ?? 0;
	}
	if (referenceType === "component") {
		const { data, error } = await supabase
			.from("location_components")
			.select("current_quantity_grams")
			.eq("location_component_id", referenceId)
			.single();
		if (error) throw new Error(`Failed to read component stock: ${error.message}`);
		return data?.current_quantity_grams ?? 0;
	}
	throw new Error(`Unknown referenceType: ${referenceType}`);
}

async function casUpdateStock(
	referenceType: string,
	referenceId: number,
	expectedStock: number,
	newStock: number,
): Promise<boolean> {
	const table = referenceType === "ingredient" ? "location_ingredients" : "location_components";
	const idCol = referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";
	const stockCol = referenceType === "ingredient" ? "current_quantity" : "current_quantity_grams";

	const { data, error } = await supabase
		.from(table)
		.update({ [stockCol]: newStock })
		.eq(idCol, referenceId)
		.eq(stockCol, expectedStock)
		.select(idCol);

	if (error) throw new Error(`Stock update failed: ${error.message}`);
	return (data?.length ?? 0) > 0;
}

router.post("/transaction", async (req: any, res: any) => {
	try {
		const {
			locationId,
			franchiseId,
			referenceType,
			referenceId,
			referenceName,
			transactionType,
			quantityChange,
			newStockLevel,
			displayUnit,
			orderId,
			notes,
		} = req.body;

		if (!locationId || !franchiseId || !referenceType || !referenceId || !referenceName || !transactionType) {
			return res.status(400).json({ error: "Missing required fields" });
		}
		if (referenceType !== "ingredient" && referenceType !== "component") {
			return res.status(400).json({ error: "referenceType must be ingredient or component" });
		}

		const isCorrection = transactionType === "manual_correction";
		const parsedQty = isCorrection ? Number(newStockLevel) : Number(quantityChange);

		if (isCorrection && (newStockLevel === undefined || isNaN(parsedQty))) {
			return res.status(400).json({ error: "manual_correction requires a numeric newStockLevel" });
		}
		if (!isCorrection && (quantityChange === undefined || isNaN(parsedQty))) {
			return res.status(400).json({ error: "quantityChange must be a number" });
		}

		for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
			const currentStock = await readStock(referenceType, referenceId);
			const finalStock = isCorrection ? parsedQty : currentStock + parsedQty;
			const finalDelta = isCorrection ? parsedQty - currentStock : parsedQty;

			const ok = await casUpdateStock(referenceType, referenceId, currentStock, finalStock);
			if (!ok) {
				if (attempt === MAX_RETRIES - 1) {
					return res.status(409).json({ error: "Stock was modified concurrently, please retry" });
				}
				continue;
			}

			const { error: txError } = await supabase
				.from("inventory_transactions")
				.insert({
					location_id: locationId,
					franchise_id: franchiseId,
					reference_type: referenceType,
					reference_id: referenceId,
					reference_name: referenceName,
					transaction_type: transactionType,
					quantity_change: finalDelta,
					current_stock: finalStock,
					display_unit: displayUnit || null,
					order_id: orderId || null,
					notes: notes || (isCorrection ? `Corrected from ${currentStock} to ${parsedQty}` : null),
				});

			if (txError) {
				console.error("[INVENTORY] Transaction insert error:", txError);
				try {
					const reverted = await casUpdateStock(referenceType, referenceId, finalStock, currentStock);
					if (reverted) {
						console.warn(`[INVENTORY] Compensating rollback succeeded (${finalStock} → ${currentStock}) for ${referenceType}:${referenceId}`);
					} else {
						console.error(`[INVENTORY] Compensating rollback FAILED for ${referenceType}:${referenceId} — stock may be desynchronized (expected ${finalStock}, wanted to revert to ${currentStock})`);
					}
				} catch (revertErr) {
					console.error(`[INVENTORY] Compensating rollback threw for ${referenceType}:${referenceId}:`, revertErr);
				}
				return res.status(500).json({ error: "Failed to write transaction" });
			}

			return res.json({ currentStock: finalStock });
		}
	} catch (err) {
		console.error("[INVENTORY] Transaction error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.get("/stock/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);

		const [ingredientRes, componentRes] = await Promise.all([
			supabase
				.from("location_ingredients")
				.select("*, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))")
				.eq("location_id", locationId),
			supabase
				.from("location_components")
				.select("*, components(id, name, prep_ahead)")
				.eq("location_id", locationId),
		]);

		return res.json({
			ingredients: ingredientRes.data || [],
			components: componentRes.data || [],
		});
	} catch (err) {
		console.error("[INVENTORY] Stock fetch error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.get("/transactions/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);
		const referenceType = req.query.referenceType;
		const referenceId = req.query.referenceId
			? parseInt(req.query.referenceId)
			: undefined;
		const limit = req.query.limit ? parseInt(req.query.limit) : 50;

		let query = supabase
			.from("inventory_transactions")
			.select("*")
			.eq("location_id", locationId)
			.order("created_at", { ascending: false })
			.limit(limit);

		if (referenceType) {
			query = query.eq("reference_type", referenceType);
		}
		if (referenceId !== undefined) {
			query = query.eq("reference_id", referenceId);
		}

		const { data, error } = await query;

		if (error) {
			console.error("[INVENTORY] Transaction history error:", error);
			return res.status(500).json({ error: "Failed to fetch transactions" });
		}

		return res.json({ transactions: data });
	} catch (err) {
		console.error("[INVENTORY] Transaction history error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/component-ingredients", async (req: any, res: any) => {
	try {
		const { franchiseId, componentId, componentName, ingredients } = req.body;

		if (franchiseId == null || componentId == null || !componentName || !ingredients?.length) {
			return res.status(400).json({ error: "Missing required fields" });
		}

		for (const ing of ingredients) {
			const { data: existing } = await supabase
				.from("component_ingredients")
				.select("component_id")
				.eq("component_id", componentId)
				.eq("ingredient_id", ing.ingredientId)
				.maybeSingle();

			if (existing) {
				if (ing.gramsPerServing) {
					const { error } = await supabase
						.from("component_ingredients")
						.update({ grams_per_serving: ing.gramsPerServing })
						.eq("component_id", componentId)
						.eq("ingredient_id", ing.ingredientId);
					if (error) {
						console.error(`[INVENTORY] Failed to update component_ingredient (${componentId}, ${ing.ingredientId}):`, error);
					}
				}
			} else {
				const { error } = await supabase
					.from("component_ingredients")
					.insert({
						component_id: componentId,
						ingredient_id: ing.ingredientId,
						grams_per_serving: ing.gramsPerServing ?? 0,
					});
				if (error) {
					console.error(`[INVENTORY] Failed to insert component_ingredient (${componentId}, ${ing.ingredientId}):`, error);
				}
			}
		}

		const needsEstimate = ingredients.filter(
			(i: any) => !i.gramsPerServing || i.gramsPerServing === 0,
		);

		if (needsEstimate.length > 0) {
			await enqueueServingSizeInit({
				franchiseId,
				componentId,
				componentName,
				ingredients: needsEstimate.map((i: any) => ({
					ingredientId: i.ingredientId,
					name: i.name,
				})),
			});
		}

		return res.json({
			saved: ingredients.length,
			pendingAiEstimate: needsEstimate.length,
		});
	} catch (err) {
		console.error("[INVENTORY] Component-ingredients error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

const MAX_WALK_BLOCKS = VECTOR_SIZE * 4;

interface ForecastItem {
	referenceId: number;
	referenceType: "ingredient" | "component";
	name: string;
	currentStock: number;
	displayUnit: string | null;
	gramsPerUnit: number | null;
	hoursUntilEmpty: number | null;
	comfortableLevel: number | null;
	restockCount: number;
	status: "green" | "yellow" | "red";
}

router.get("/forecast/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);

		const [ingredientRes, componentRes, vectorRes, comfortableLevels] =
			await Promise.all([
				supabase
					.from("location_ingredients")
					.select(
						"location_ingredient_id, current_quantity, low_threshold, preferred_display_unit, grams_per_unit, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))",
					)
					.eq("location_id", locationId),
				supabase
					.from("location_components")
					.select(
						"location_component_id, current_quantity_grams, low_threshold, preferred_display_unit, grams_per_unit, components(id, name)",
					)
					.eq("location_id", locationId),
				supabase
					.from("usage_vectors")
					.select("reference_type, reference_id, vector")
					.eq("location_id", locationId),
				getComfortableLevelsForLocation(locationId),
			]);

		const vectorMap = new Map<string, number[]>();
		for (const v of vectorRes.data || []) {
			vectorMap.set(`${v.reference_type}:${v.reference_id}`, v.vector as number[]);
		}

		const nowSlot = slotIndex(new Date());
		const forecast: ForecastItem[] = [];

		for (const row of ingredientRes.data || []) {
			const refId = row.location_ingredient_id as number;
			const currentStock = (row.current_quantity as number) ?? 0;
			const name =
				(row as any).ingredients?.zorgo_ingredients?.name ??
				`Ingredient ${(row as any).ingredients?.id ?? refId}`;
			const key = `ingredient:${refId}`;

			const vector = vectorMap.get(key);
			const comfortable: ComfortableLevel = comfortableLevels.get(key) ?? {
				level: null,
				restockCount: 0,
				alertThreshold: null,
			};

			forecast.push({
				referenceId: refId,
				referenceType: "ingredient",
				name,
				currentStock,
				displayUnit: (row.preferred_display_unit as string) ?? null,
				gramsPerUnit: (row.grams_per_unit as number) ?? null,
				hoursUntilEmpty: walkForward(currentStock, vector, nowSlot),
				comfortableLevel: comfortable.level,
				restockCount: comfortable.restockCount,
				status: getStockStatus(currentStock, comfortable, row.low_threshold as number | null),
			});
		}

		for (const row of componentRes.data || []) {
			const refId = row.location_component_id as number;
			const currentStock = (row.current_quantity_grams as number) ?? 0;
			const name =
				(row as any).components?.name ?? `Component ${refId}`;
			const key = `component:${refId}`;

			const vector = vectorMap.get(key);
			const comfortable: ComfortableLevel = comfortableLevels.get(key) ?? {
				level: null,
				restockCount: 0,
				alertThreshold: null,
			};

			forecast.push({
				referenceId: refId,
				referenceType: "component",
				name,
				currentStock,
				displayUnit: (row.preferred_display_unit as string) ?? null,
				gramsPerUnit: (row.grams_per_unit as number) ?? null,
				hoursUntilEmpty: walkForward(currentStock, vector, nowSlot),
				comfortableLevel: comfortable.level,
				restockCount: comfortable.restockCount,
				status: getStockStatus(currentStock, comfortable, row.low_threshold as number | null),
			});
		}

		const statusOrder: Record<string, number> = { red: 0, yellow: 1, green: 2 };
		forecast.sort((a, b) => {
			const s = statusOrder[a.status] - statusOrder[b.status];
			if (s !== 0) return s;
			const aHrs = a.hoursUntilEmpty ?? Infinity;
			const bHrs = b.hoursUntilEmpty ?? Infinity;
			return aHrs - bHrs;
		});

		return res.json({ forecast });
	} catch (err) {
		console.error("[INVENTORY] Forecast error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.get("/analytics/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);

		const [confidenceMap, vectorRes] = await Promise.all([
			computeConfidenceForLocation(locationId),
			supabase
				.from("usage_vectors")
				.select("reference_type, reference_id, vector")
				.eq("location_id", locationId),
		]);

		const confidence: Record<string, { score: number | null; verified: boolean; correctionCount: number }> = {};
		for (const [key, val] of confidenceMap) {
			confidence[key] = val;
		}

		const vectors: Record<string, number[]> = {};
		for (const v of vectorRes.data || []) {
			vectors[`${v.reference_type}:${v.reference_id}`] = v.vector as number[];
		}

		return res.json({ confidence, vectors });
	} catch (err) {
		console.error("[INVENTORY] Analytics error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

function walkForward(
	currentStock: number,
	vector: number[] | undefined,
	startSlot: number,
): number | null {
	if (!vector || vector.length !== VECTOR_SIZE) return null;
	if (currentStock <= 0) return 0;

	let stock = currentStock;
	let blocks = 0;

	while (stock > 0 && blocks < MAX_WALK_BLOCKS) {
		const slot = (startSlot + 1 + blocks) % VECTOR_SIZE;
		stock -= vector[slot];
		blocks++;
	}

	if (stock > 0) return null;

	return blocks * 0.5;
}

router.post("/setup-unit", async (req: any, res: any) => {
	try {
		const { locationIngredientId, unitName, gramsPerUnit } = req.body;

		if (!locationIngredientId || !unitName || !gramsPerUnit || gramsPerUnit <= 0) {
			return res.status(400).json({ error: "locationIngredientId, unitName, and gramsPerUnit (>0) required" });
		}

		const { error } = await supabase
			.from("location_ingredients")
			.update({ preferred_display_unit: unitName, grams_per_unit: gramsPerUnit })
			.eq("location_ingredient_id", locationIngredientId);

		if (error) {
			console.error("[INVENTORY] Unit setup error:", error);
			return res.status(500).json({ error: error.message });
		}

		return res.json({ success: true, unitName, gramsPerUnit });
	} catch (err) {
		console.error("[INVENTORY] Unit setup error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/setup-component-unit", async (req: any, res: any) => {
	try {
		const { locationComponentId, unitName, gramsPerUnit } = req.body;

		if (!locationComponentId || !unitName || !gramsPerUnit || gramsPerUnit <= 0) {
			return res.status(400).json({
				error: "locationComponentId, unitName, and gramsPerUnit (>0) required",
			});
		}

		const { error } = await supabase
			.from("location_components")
			.update({ preferred_display_unit: unitName, grams_per_unit: gramsPerUnit })
			.eq("location_component_id", locationComponentId);

		if (error) {
			console.error("[INVENTORY] Component unit setup error:", error);
			return res.status(500).json({ error: error.message });
		}

		return res.json({ success: true, unitName, gramsPerUnit });
	} catch (err) {
		console.error("[INVENTORY] Component unit setup error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

export default router;
