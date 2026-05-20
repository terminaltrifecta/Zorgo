import express from "express";
import { estimateServingsPerItem, estimateUnitOptions } from "@zorgo/backend";
import { supabase } from "../../lib/clients";
import { enqueueServingSizeInit } from "../inventory/producer";
import { VECTOR_SIZE, slotIndex } from "../inventory/utils";
import { walkForward } from "../inventory/math/vector";
import {
	getComfortableLevelsForLocation,
	getStockStatus,
	type ComfortableLevel,
} from "../inventory/comfortableLevel";
import { computeConfidenceForLocation } from "../inventory/confidence";
import { maybeCorrectGPU } from "../inventory/gpuCorrection";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { runNudgingForLocation } from "../inventory/nudging";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";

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

router.post("/item-recipe", async (req: any, res: any) => {
	try {
		const { itemId, rows } = req.body ?? {};
		if (typeof itemId !== "number") {
			return res.status(400).json({ error: "itemId is required" });
		}
		if (!Array.isArray(rows)) {
			return res.status(400).json({ error: "rows must be an array" });
		}

		const cleaned: Array<{ component_id: number; servings_per_item: number }> = [];
		for (const r of rows) {
			const cid = Number(r?.componentId);
			const spi = Number(r?.servingsPerItem);
			if (!Number.isFinite(cid) || cid <= 0) continue;
			if (!Number.isFinite(spi) || spi <= 0) continue;
			cleaned.push({ component_id: cid, servings_per_item: spi });
		}

		const keepIds = cleaned.map((r) => r.component_id);
		const deleteQuery = supabase
			.from("item_components")
			.delete()
			.eq("item_id", itemId);
		const { error: delErr } = keepIds.length > 0
			? await deleteQuery.not("component_id", "in", `(${keepIds.join(",")})`)
			: await deleteQuery;
		if (delErr) {
			console.error("[INVENTORY] item-recipe delete failed:", delErr);
			return res.status(500).json({ error: delErr.message });
		}

		if (cleaned.length > 0) {
			const upsertRows = cleaned.map((r) => ({ item_id: itemId, ...r }));
			const { error: upErr } = await supabase
				.from("item_components")
				.upsert(upsertRows, { onConflict: "item_id,component_id" });
			if (upErr) {
				console.error("[INVENTORY] item-recipe upsert failed:", upErr);
				return res.status(500).json({ error: upErr.message });
			}
		}

		return res.json({ saved: cleaned.length });
	} catch (err) {
		console.error("[INVENTORY] item-recipe error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/estimate-unit", async (req: any, res: any) => {
	try {
		const { name, packaging } = req.body ?? {};
		if (typeof name !== "string" || !name.trim()) {
			return res.status(400).json({ error: "name is required" });
		}
		if (typeof packaging !== "string" || !packaging.trim()) {
			return res.status(400).json({ error: "packaging is required" });
		}
		const candidates = await estimateUnitOptions(name.trim(), packaging.trim());
		return res.json({ candidates });
	} catch (err) {
		console.error("[INVENTORY] Estimate unit error:", err);
		return res.status(500).json({ error: "Failed to estimate unit" });
	}
});

router.post("/estimate-servings", async (req: any, res: any) => {
	try {
		const { itemName, componentId } = req.body ?? {};
		if (typeof itemName !== "string" || !itemName.trim()) {
			return res.status(400).json({ error: "itemName is required" });
		}
		if (typeof componentId !== "number" || !Number.isFinite(componentId)) {
			return res.status(400).json({ error: "componentId must be a number" });
		}

		const { data: comp, error: compErr } = await supabase
			.from("components")
			.select("id, name")
			.eq("id", componentId)
			.maybeSingle();
		if (compErr) return res.status(500).json({ error: compErr.message });
		if (!comp) return res.status(404).json({ error: "Component not found" });

		const { data: ingRows, error: ingErr } = await supabase
			.from("component_ingredients")
			.select("grams_per_serving")
			.eq("component_id", componentId);
		if (ingErr) return res.status(500).json({ error: ingErr.message });

		const gramsPerServing = (ingRows ?? []).reduce(
			(sum, r: any) => sum + Number(r.grams_per_serving ?? 0),
			0,
		);

		const candidates = await estimateServingsPerItem(
			itemName.trim(),
			(comp as any).name as string,
			gramsPerServing,
		);
		return res.json({
			candidates,
			componentName: (comp as any).name,
			gramsPerServing,
		});
	} catch (err) {
		console.error("[INVENTORY] Estimate servings error:", err);
		return res.status(500).json({ error: "Failed to estimate servings" });
	}
});

router.post("/threshold", async (req: any, res: any) => {
	try {
		const { locationId, referenceType, referenceId, lowThreshold } = req.body;
		if (!locationId || !referenceType || !referenceId) {
			return res.status(400).json({ error: "Missing required fields" });
		}
		if (referenceType !== "ingredient" && referenceType !== "component") {
			return res.status(400).json({ error: "referenceType must be ingredient or component" });
		}

		const value = lowThreshold === null || lowThreshold === undefined || lowThreshold === ""
			? null
			: Number(lowThreshold);
		if (value !== null && (isNaN(value) || value < 0)) {
			return res.status(400).json({ error: "lowThreshold must be a non-negative number or null" });
		}

		const table = referenceType === "ingredient" ? "location_ingredients" : "location_components";
		const idCol = referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";

		const { error } = await supabase
			.from(table)
			.update({ low_threshold: value })
			.eq(idCol, referenceId);
		if (error) return res.status(500).json({ error: error.message });

		return res.json({ success: true, lowThreshold: value });
	} catch (err) {
		console.error("[INVENTORY] Threshold update error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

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
			quantityUnits,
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

		const parsedUnits = quantityUnits != null && !isNaN(Number(quantityUnits)) ? Number(quantityUnits) : null;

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

			const { data: insertedTx, error: txError } = await supabase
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
					quantity_units: parsedUnits,
				})
				.select("id, created_at")
				.maybeSingle();

			if (txError) {
				console.error("[INVENTORY] Transaction insert failed, rolling stock back:", txError);
				await casUpdateStock(referenceType, referenceId, finalStock, currentStock).catch((e) =>
					console.error(`[INVENTORY] Rollback threw for ${referenceType}:${referenceId}:`, e),
				);
				return res.status(500).json({ error: "Failed to write transaction" });
			}

			if (isCorrection && insertedTx?.id) {
				maybeCorrectGPU({
					correctionId: insertedTx.id,
					locationId,
					referenceType,
					referenceId,
					correctionStock: finalStock,
					correctionDisplayUnit: displayUnit || null,
					correctionCreatedAt: insertedTx.created_at,
				});
			}

			notifyZorgoEvent(
				"inventory.stock_changed",
				Number(franchiseId),
				{ location_id: Number(locationId) },
				Number(locationId),
			);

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
						"location_component_id, current_quantity_grams, low_threshold, preferred_display_unit, grams_per_unit, components(id, name, prep_ahead)",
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
			// Fresh-prep components don't have a real stock counter — their availability
			// flows through ingredient rows. Forecasting them with current_quantity_grams
			// produces noise (the counter only ever decrements), so omit them entirely.
			if ((row as any).components?.prep_ahead === false) continue;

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

type UnitTarget = { kind: "ingredient" | "component"; parentId: number };

function resolveUnitTarget(body: any): UnitTarget | { error: string } {
	const isComponent = Number(body.locationComponentId) > 0;
	const isIngredient = Number(body.locationIngredientId) > 0;
	if (isComponent === isIngredient) {
		return { error: "Send exactly one of locationIngredientId or locationComponentId" };
	}
	return isComponent
		? { kind: "component", parentId: Number(body.locationComponentId) }
		: { kind: "ingredient", parentId: Number(body.locationIngredientId) };
}

const UNIT_TABLES = {
	ingredient: { units: "location_ingredient_units", parent: "location_ingredients", parentId: "location_ingredient_id", fk: "location_ingredient_id" },
	component:  { units: "location_component_units",  parent: "location_components",  parentId: "location_component_id",  fk: "location_component_id" },
} as const;

async function syncParentDefault(t: UnitTarget) {
	const cfg = UNIT_TABLES[t.kind];
	const { data: def } = await supabase
		.from(cfg.units)
		.select("name, grams_per_unit")
		.eq(cfg.fk, t.parentId)
		.eq("is_default", true)
		.maybeSingle();
	if (!def) return;
	await supabase
		.from(cfg.parent)
		.update({ preferred_display_unit: def.name, grams_per_unit: def.grams_per_unit })
		.eq(cfg.parentId, t.parentId);
}

router.post("/setup-unit", async (req: any, res: any) => {
	try {
		const { unitName, gramsPerUnit } = req.body;
		if (!unitName || !gramsPerUnit || gramsPerUnit <= 0) {
			return res.status(400).json({ error: "unitName and gramsPerUnit (>0) required" });
		}
		const t = resolveUnitTarget(req.body);
		if ("error" in t) return res.status(400).json(t);

		const cfg = UNIT_TABLES[t.kind];

		await supabase.from(cfg.units).update({ is_default: false }).eq(cfg.fk, t.parentId);

		const { error: upErr } = await supabase
			.from(cfg.units)
			.upsert({
				[cfg.fk]: t.parentId,
				name: unitName,
				grams_per_unit: gramsPerUnit,
				is_default: true,
				source: "manual",
				updated_at: new Date().toISOString(),
			}, { onConflict: `${cfg.fk},name` });
		if (upErr) {
			console.error("[INVENTORY] Unit upsert error:", upErr);
			return res.status(500).json({ error: upErr.message });
		}

		await syncParentDefault(t);
		return res.json({ success: true, unitName, gramsPerUnit });
	} catch (err) {
		console.error("[INVENTORY] Unit setup error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.get("/units", async (req: any, res: any) => {
	try {
		const t = resolveUnitTarget(req.query);
		if ("error" in t) return res.status(400).json(t);
		const cfg = UNIT_TABLES[t.kind];
		const { data, error } = await supabase
			.from(cfg.units)
			.select("id, name, grams_per_unit, is_default, source")
			.eq(cfg.fk, t.parentId)
			.order("is_default", { ascending: false })
			.order("name", { ascending: true });
		if (error) return res.status(500).json({ error: error.message });
		return res.json({ units: data ?? [] });
	} catch (err) {
		console.error("[INVENTORY] Units list error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/units", async (req: any, res: any) => {
	try {
		const { unitName, gramsPerUnit, source } = req.body;
		if (!unitName || !gramsPerUnit || gramsPerUnit <= 0) {
			return res.status(400).json({ error: "unitName and gramsPerUnit (>0) required" });
		}
		const t = resolveUnitTarget(req.body);
		if ("error" in t) return res.status(400).json(t);
		const cfg = UNIT_TABLES[t.kind];

		const { count } = await supabase
			.from(cfg.units)
			.select("id", { count: "exact", head: true })
			.eq(cfg.fk, t.parentId);
		const makeDefault = !count || count === 0;

		const { data, error } = await supabase
			.from(cfg.units)
			.upsert({
				[cfg.fk]: t.parentId,
				name: unitName,
				grams_per_unit: gramsPerUnit,
				is_default: makeDefault,
				source: source === "ai_suggested" ? "ai_suggested" : "manual",
				updated_at: new Date().toISOString(),
			}, { onConflict: `${cfg.fk},name` })
			.select("id, name, grams_per_unit, is_default, source")
			.maybeSingle();
		if (error) {
			console.error("[INVENTORY] Unit create error:", error);
			return res.status(500).json({ error: error.message });
		}
		if (makeDefault) await syncParentDefault(t);
		return res.json({ unit: data });
	} catch (err) {
		console.error("[INVENTORY] Unit create error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/units/default", async (req: any, res: any) => {
	try {
		const { unitId } = req.body;
		const t = resolveUnitTarget(req.body);
		if ("error" in t) return res.status(400).json(t);
		if (!unitId) return res.status(400).json({ error: "unitId required" });
		const cfg = UNIT_TABLES[t.kind];

		await supabase.from(cfg.units).update({ is_default: false }).eq(cfg.fk, t.parentId);
		const { error } = await supabase
			.from(cfg.units)
			.update({ is_default: true })
			.eq("id", Number(unitId))
			.eq(cfg.fk, t.parentId);
		if (error) return res.status(500).json({ error: error.message });

		await syncParentDefault(t);
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] Unit default error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.delete("/units/:id", async (req: any, res: any) => {
	try {
		const t = resolveUnitTarget(req.query);
		if ("error" in t) return res.status(400).json(t);
		const cfg = UNIT_TABLES[t.kind];

		const { data: row } = await supabase
			.from(cfg.units)
			.select("is_default")
			.eq("id", Number(req.params.id))
			.eq(cfg.fk, t.parentId)
			.maybeSingle();
		if (!row) return res.status(404).json({ error: "Unit not found" });
		if (row.is_default) return res.status(400).json({ error: "Cannot delete the default unit. Set another as default first." });

		const { error } = await supabase
			.from(cfg.units)
			.delete()
			.eq("id", Number(req.params.id));
		if (error) return res.status(500).json({ error: error.message });
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] Unit delete error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.delete("/ingredients/:locationIngredientId", async (req: any, res: any) => {
	try {
		const id = Number(req.params.locationIngredientId);
		if (!id) return res.status(400).json({ error: "locationIngredientId required" });

		await supabase.from("location_ingredient_units").delete().eq("location_ingredient_id", id);
		await supabase.from("inventory_transactions").delete().eq("reference_type", "ingredient").eq("reference_id", id);
		await supabase.from("usage_vectors").delete().eq("reference_type", "ingredient").eq("reference_id", id);

		const { error } = await supabase
			.from("location_ingredients")
			.delete()
			.eq("location_ingredient_id", id);
		if (error) return res.status(500).json({ error: error.message });
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] delete ingredient error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.delete("/components/:locationComponentId", async (req: any, res: any) => {
	try {
		const id = Number(req.params.locationComponentId);
		if (!id) return res.status(400).json({ error: "locationComponentId required" });

		await supabase.from("location_component_units").delete().eq("location_component_id", id);
		await supabase.from("inventory_transactions").delete().eq("reference_type", "component").eq("reference_id", id);
		await supabase.from("usage_vectors").delete().eq("reference_type", "component").eq("reference_id", id);

		const { error } = await supabase
			.from("location_components")
			.delete()
			.eq("location_component_id", id);
		if (error) return res.status(500).json({ error: error.message });
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] delete component error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

router.post("/components/notify-added", async (req: any, res: any) => {
	try {
		const { locationComponentId, componentId, componentName, locationId, franchiseId } = req.body;
		if (!locationComponentId || !componentId || !componentName || !locationId || !franchiseId) {
			return res
				.status(400)
				.json({ error: "locationComponentId, componentId, componentName, locationId, franchiseId required" });
		}

		const { count } = await supabase
			.from("component_ingredients")
			.select("component_id", { count: "exact", head: true })
			.eq("component_id", Number(componentId));

		// Prepped components (those with a recipe) don't need packaging suggestions.
		if ((count ?? 0) > 0) {
			return res.json({ success: true, skipped: "prepped" });
		}

		notifyZorgoEvent(
			"inventory.component_added",
			Number(franchiseId),
			{
				location_component_id: Number(locationComponentId),
				component_name: String(componentName),
				location_id: Number(locationId),
			},
			Number(locationId),
		);
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] component notify-added error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

// Dev: trigger the nightly nudging routine on demand for a single location.
router.post("/dev/run-nudging", async (req: any, res: any) => {
	try {
		const locationId = Number(req.body?.locationId);
		if (!locationId) return res.status(400).json({ error: "locationId required" });
		const result = await runNudgingForLocation(locationId);
		return res.json({ success: true, ...result });
	} catch (err: any) {
		console.error("[INVENTORY] dev run-nudging error:", err);
		return res.status(500).json({ error: err?.message || "Internal server error" });
	}
});

// Dev: place a synthetic order at a location, write the same rows a real paid order would,
// then deduct inventory via the real completion path.
// Body: { locationId, itemId, quantity }
router.post("/dev/simulate-order", async (req: any, res: any) => {
	try {
		const locationId = Number(req.body?.locationId);
		const itemId = Number(req.body?.itemId);
		const quantity = Math.max(1, Number(req.body?.quantity) || 1);
		if (!locationId || !itemId) {
			return res.status(400).json({ error: "locationId and itemId required" });
		}

		const { data: item } = await supabase
			.from("items")
			.select("item_id, name, price")
			.eq("item_id", itemId)
			.maybeSingle();
		if (!item) return res.status(404).json({ error: "Item not found" });

		const { data: itemComponents, error: itemComponentsErr } = await supabase
			.from("item_components")
			.select("component_id, servings_per_item")
			.eq("item_id", itemId);
		if (itemComponentsErr) {
			return res.status(500).json({ error: itemComponentsErr.message });
		}
		if (!itemComponents?.length) {
			return res.status(400).json({ error: "Item has no components — nothing to deduct or nudge against" });
		}

		const { data: stubOrder, error: orderErr } = await supabase
			.from("orders")
			.insert({
				customer_id: 98,
				location_id: locationId,
				order_status: 1,
				subtotal: 0,
				total: 0,
				tax: 0,
				service_fee: 0,
				discount: 0,
				time_placed: new Date().toISOString(),
			})
			.select("order_id")
			.single();
		if (orderErr || !stubOrder) {
			return res.status(500).json({ error: orderErr?.message || "Could not create stub order" });
		}

		const { data: stubOrderItem, error: itemErr } = await supabase
			.from("order_items")
			.insert({
				order_id: stubOrder.order_id,
				item_id: itemId,
				quantity,
				price_at_order: item.price ?? 0,
			})
			.select("order_item_id")
			.single();
		if (itemErr || !stubOrderItem) {
			return res.status(500).json({ error: itemErr?.message || "Could not create order_item" });
		}

		const oicRows = itemComponents.map((c: any) => ({
			order_item_id: stubOrderItem.order_item_id,
			component_id: c.component_id,
			quantity_servings: c.servings_per_item ?? 1,
		}));
		const { error: oicErr } = await supabase.from("order_item_components").insert(oicRows);
		if (oicErr) return res.status(500).json({ error: oicErr.message });

		await deductInventoryForCompletedOrder(stubOrder.order_id);

		return res.json({
			success: true,
			orderId: stubOrder.order_id,
			itemName: item.name,
			quantity,
			componentsDeducted: itemComponents.length,
		});
	} catch (err: any) {
		console.error("[INVENTORY] dev simulate-order error:", err);
		return res.status(500).json({ error: err?.message || "Internal server error" });
	}
});

router.post("/ingredients/notify-added", async (req: any, res: any) => {
	try {
		const { locationIngredientId, ingredientName, locationId, franchiseId } = req.body;
		if (!locationIngredientId || !ingredientName || !locationId || !franchiseId) {
			return res.status(400).json({ error: "locationIngredientId, ingredientName, locationId, franchiseId required" });
		}
		notifyZorgoEvent(
			"inventory.ingredient_added",
			Number(franchiseId),
			{
				location_ingredient_id: Number(locationIngredientId),
				ingredient_name: String(ingredientName),
				location_id: Number(locationId),
			},
			Number(locationId),
		);
		return res.json({ success: true });
	} catch (err) {
		console.error("[INVENTORY] notify-added error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

export default router;
