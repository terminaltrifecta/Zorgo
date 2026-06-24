import { Hono } from "hono";
import { estimateServingsPerItem, estimateUnitOptions } from "@zorgo/backend";
import { supabase } from "../../lib/clients";
import { enqueueServingSizeInit } from "../inventory/producer";
import { VECTOR_SIZE, slotIndex } from "../inventory/utils";
import { walkForward } from "../inventory/math/vector";
import { getComfortableLevelsForLocation, getStockStatus, type ComfortableLevel } from "../inventory/comfortableLevel";
import { computeConfidenceForLocation } from "../inventory/confidence";
import { maybeCorrectGPU } from "../inventory/gpuCorrection";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();
const MAX_RETRIES = 3;

async function readStock(referenceType: string, referenceId: number): Promise<number> {
	if (referenceType === "ingredient") {
		const { data, error } = await supabase.from("location_ingredients").select("current_quantity").eq("location_ingredient_id", referenceId).single();
		if (error) throw new Error(`Failed to read ingredient stock: ${error.message}`);
		return data?.current_quantity ?? 0;
	}
	if (referenceType === "component") {
		const { data, error } = await supabase.from("location_components").select("current_quantity_grams").eq("location_component_id", referenceId).single();
		if (error) throw new Error(`Failed to read component stock: ${error.message}`);
		return data?.current_quantity_grams ?? 0;
	}
	throw new Error(`Unknown referenceType: ${referenceType}`);
}

async function casUpdateStock(referenceType: string, referenceId: number, expectedStock: number, newStock: number): Promise<boolean> {
	const table = referenceType === "ingredient" ? "location_ingredients" : "location_components";
	const idCol = referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";
	const stockCol = referenceType === "ingredient" ? "current_quantity" : "current_quantity_grams";

	const { data, error } = await supabase.from(table).update({ [stockCol]: newStock }).eq(idCol, referenceId).eq(stockCol, expectedStock).select(idCol);
	if (error) throw new Error(`Stock update failed: ${error.message}`);
	return (data?.length ?? 0) > 0;
}

app.post("/item-recipe", async (c) => {
	const { itemId, rows } = await c.req.json() ?? {};
	if (typeof itemId !== "number") return c.json({ error: "itemId is required" }, 400);
	if (!Array.isArray(rows)) return c.json({ error: "rows must be an array" }, 400);

	const cleaned: Array<{ component_id: number; servings_per_item: number }> = [];
	for (const r of rows) {
		const cid = Number(r?.componentId);
		const spi = Number(r?.servingsPerItem);
		if (!Number.isFinite(cid) || cid <= 0) continue;
		if (!Number.isFinite(spi) || spi <= 0) continue;
		cleaned.push({ component_id: cid, servings_per_item: spi });
	}

	const keepIds = cleaned.map((r) => r.component_id);
	const deleteQuery = supabase.from("item_components").delete().eq("item_id", itemId);
	const { error: delErr } = keepIds.length > 0 ? await deleteQuery.not("component_id", "in", `(${keepIds.join(",")})`) : await deleteQuery;
	if (delErr) {
		log.error({ delErr }, "[INVENTORY] item-recipe delete failed");
		return c.json({ error: delErr.message }, 500);
	}

	if (cleaned.length > 0) {
		const upsertRows = cleaned.map((r) => ({ item_id: itemId, ...r }));
		const { error: upErr } = await supabase.from("item_components").upsert(upsertRows, { onConflict: "item_id,component_id" });
		if (upErr) {
			log.error({ upErr }, "[INVENTORY] item-recipe upsert failed");
			return c.json({ error: upErr.message }, 500);
		}
	}

	return c.json({ saved: cleaned.length });
});

app.post("/estimate-unit", async (c) => {
	const { name, packaging } = await c.req.json() ?? {};
	if (typeof name !== "string" || !name.trim()) return c.json({ error: "name is required" }, 400);
	if (typeof packaging !== "string" || !packaging.trim()) return c.json({ error: "packaging is required" }, 400);
	const candidates = await estimateUnitOptions(name.trim(), packaging.trim());
	return c.json({ candidates });
});

app.post("/estimate-servings", async (c) => {
	const { itemName, componentId } = await c.req.json() ?? {};
	if (typeof itemName !== "string" || !itemName.trim()) return c.json({ error: "itemName is required" }, 400);
	if (typeof componentId !== "number" || !Number.isFinite(componentId)) return c.json({ error: "componentId must be a number" }, 400);

	const { data: comp, error: compErr } = await supabase.from("components").select("id, name").eq("id", componentId).maybeSingle();
	if (compErr) return c.json({ error: compErr.message }, 500);
	if (!comp) return c.json({ error: "Component not found" }, 404);

	const { data: ingRows, error: ingErr } = await supabase.from("component_ingredients").select("grams_per_serving").eq("component_id", componentId);
	if (ingErr) return c.json({ error: ingErr.message }, 500);

	const gramsPerServing = (ingRows ?? []).reduce((sum, r: any) => sum + Number(r.grams_per_serving ?? 0), 0);
	const candidates = await estimateServingsPerItem(itemName.trim(), (comp as any).name as string, gramsPerServing);
	return c.json({ candidates, componentName: (comp as any).name, gramsPerServing });
});

app.post("/threshold", async (c) => {
	const { locationId, referenceType, referenceId, lowThreshold } = await c.req.json();
	if (!locationId || !referenceType || !referenceId) return c.json({ error: "Missing required fields" }, 400);
	if (referenceType !== "ingredient" && referenceType !== "component") return c.json({ error: "referenceType must be ingredient or component" }, 400);

	const value = lowThreshold === null || lowThreshold === undefined || lowThreshold === "" ? null : Number(lowThreshold);
	if (value !== null && (isNaN(value) || value < 0)) return c.json({ error: "lowThreshold must be a non-negative number or null" }, 400);

	const table = referenceType === "ingredient" ? "location_ingredients" : "location_components";
	const idCol = referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";

	const { error } = await supabase.from(table).update({ low_threshold: value }).eq(idCol, referenceId);
	if (error) return c.json({ error: error.message }, 500);

	return c.json({ success: true, lowThreshold: value });
});

app.post("/transaction", async (c) => {
	const { locationId, franchiseId, referenceType, referenceId, referenceName, transactionType, quantityChange, newStockLevel, displayUnit, orderId, notes, quantityUnits } = await c.req.json();

	if (!locationId || !franchiseId || !referenceType || !referenceId || !referenceName || !transactionType) return c.json({ error: "Missing required fields" }, 400);
	if (referenceType !== "ingredient" && referenceType !== "component") return c.json({ error: "referenceType must be ingredient or component" }, 400);

	const isCorrection = transactionType === "manual_correction";
	const parsedQty = isCorrection ? Number(newStockLevel) : Number(quantityChange);

	if (isCorrection && (newStockLevel === undefined || isNaN(parsedQty))) return c.json({ error: "manual_correction requires a numeric newStockLevel" }, 400);
	if (!isCorrection && (quantityChange === undefined || isNaN(parsedQty))) return c.json({ error: "quantityChange must be a number" }, 400);

	const parsedUnits = quantityUnits != null && !isNaN(Number(quantityUnits)) ? Number(quantityUnits) : null;

	for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
		const currentStock = await readStock(referenceType, referenceId);
		const finalStock = isCorrection ? parsedQty : currentStock + parsedQty;
		const finalDelta = isCorrection ? parsedQty - currentStock : parsedQty;

		const ok = await casUpdateStock(referenceType, referenceId, currentStock, finalStock);
		if (!ok) {
			if (attempt === MAX_RETRIES - 1) return c.json({ error: "Stock was modified concurrently, please retry" }, 409);
			continue;
		}

		const { data: insertedTx, error: txError } = await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId, franchise_id: franchiseId, reference_type: referenceType, reference_id: referenceId,
				reference_name: referenceName, transaction_type: transactionType, quantity_change: finalDelta, current_stock: finalStock,
				display_unit: displayUnit || null, order_id: orderId || null,
				notes: notes || (isCorrection ? `Corrected from ${currentStock} to ${parsedQty}` : null), quantity_units: parsedUnits,
			})
			.select("id, created_at")
			.maybeSingle();

		if (txError) {
			log.error({ txError }, "[INVENTORY] Transaction insert failed, rolling stock back");
			await casUpdateStock(referenceType, referenceId, finalStock, currentStock).catch((e) =>
				log.error(e, `[INVENTORY] Rollback threw for ${referenceType}:${referenceId}`),
			);
			return c.json({ error: "Failed to write transaction" }, 500);
		}

		if (isCorrection && insertedTx?.id) {
			maybeCorrectGPU({ correctionId: insertedTx.id, locationId, referenceType, referenceId, correctionStock: finalStock, correctionDisplayUnit: displayUnit || null, correctionCreatedAt: insertedTx.created_at });
		}

		notifyZorgoEvent("inventory.stock_changed", Number(franchiseId), { location_id: Number(locationId) }, Number(locationId));
		return c.json({ currentStock: finalStock });
	}

	return c.json({ error: "Max retries exceeded" }, 500);
});

app.get("/stock/:locationId", async (c) => {
	const locationId = parseInt(c.req.param("locationId"));
	const [ingredientRes, componentRes] = await Promise.all([
		supabase.from("location_ingredients").select("*, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))").eq("location_id", locationId),
		supabase.from("location_components").select("*, components(id, name, prep_ahead)").eq("location_id", locationId),
	]);
	return c.json({ ingredients: ingredientRes.data || [], components: componentRes.data || [] });
});

app.get("/transactions/:locationId", async (c) => {
	const locationId = parseInt(c.req.param("locationId"));
	const referenceType = c.req.query("referenceType");
	const referenceId = c.req.query("referenceId") ? parseInt(c.req.query("referenceId")!) : undefined;
	const limit = c.req.query("limit") ? parseInt(c.req.query("limit")!) : 50;

	let query = supabase.from("inventory_transactions").select("*").eq("location_id", locationId).order("created_at", { ascending: false }).limit(limit);
	if (referenceType) query = query.eq("reference_type", referenceType);
	if (referenceId !== undefined) query = query.eq("reference_id", referenceId);

	const { data, error } = await query;
	if (error) return c.json({ error: "Failed to fetch transactions" }, 500);
	return c.json({ transactions: data });
});

app.post("/component-ingredients", async (c) => {
	const { franchiseId, componentId, componentName, ingredients } = await c.req.json();
	if (franchiseId == null || componentId == null || !componentName || !ingredients?.length) return c.json({ error: "Missing required fields" }, 400);

	for (const ing of ingredients) {
		const { data: existing } = await supabase.from("component_ingredients").select("component_id").eq("component_id", componentId).eq("ingredient_id", ing.ingredientId).maybeSingle();
		if (existing) {
			if (ing.gramsPerServing) {
				const { error } = await supabase.from("component_ingredients").update({ grams_per_serving: ing.gramsPerServing }).eq("component_id", componentId).eq("ingredient_id", ing.ingredientId);
				if (error) log.error({ componentId, ingredientId: ing.ingredientId, error }, "[INVENTORY] Failed to update component_ingredient");
			}
		} else {
			const { error } = await supabase.from("component_ingredients").insert({ component_id: componentId, ingredient_id: ing.ingredientId, grams_per_serving: ing.gramsPerServing ?? 0 });
			if (error) log.error({ componentId, ingredientId: ing.ingredientId, error }, "[INVENTORY] Failed to insert component_ingredient");
		}
	}

	const needsEstimate = ingredients.filter((i: any) => !i.gramsPerServing || i.gramsPerServing === 0);
	if (needsEstimate.length > 0) {
		await enqueueServingSizeInit({ franchiseId, componentId, componentName, ingredients: needsEstimate.map((i: any) => ({ ingredientId: i.ingredientId, name: i.name })) });
	}

	return c.json({ saved: ingredients.length, pendingAiEstimate: needsEstimate.length });
});

interface ForecastItem {
	referenceId: number; referenceType: "ingredient" | "component"; name: string; currentStock: number;
	displayUnit: string | null; gramsPerUnit: number | null; hoursUntilEmpty: number | null;
	comfortableLevel: number | null; restockCount: number; status: "green" | "yellow" | "red";
}

app.get("/forecast/:locationId", async (c) => {
	const locationId = parseInt(c.req.param("locationId"));

	const [ingredientRes, componentRes, vectorRes, comfortableLevels] = await Promise.all([
		supabase.from("location_ingredients").select("location_ingredient_id, current_quantity, low_threshold, preferred_display_unit, grams_per_unit, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))").eq("location_id", locationId),
		supabase.from("location_components").select("location_component_id, current_quantity_grams, low_threshold, preferred_display_unit, grams_per_unit, components(id, name, prep_ahead)").eq("location_id", locationId),
		supabase.from("usage_vectors").select("reference_type, reference_id, vector").eq("location_id", locationId),
		getComfortableLevelsForLocation(locationId),
	]);

	const vectorMap = new Map<string, number[]>();
	for (const v of vectorRes.data || []) vectorMap.set(`${v.reference_type}:${v.reference_id}`, v.vector as number[]);

	const nowSlot = slotIndex(new Date());
	const forecast: ForecastItem[] = [];

	for (const row of ingredientRes.data || []) {
		const refId = row.location_ingredient_id as number;
		const currentStock = (row.current_quantity as number) ?? 0;
		const name = (row as any).ingredients?.zorgo_ingredients?.name ?? `Ingredient ${(row as any).ingredients?.id ?? refId}`;
		const key = `ingredient:${refId}`;
		const vector = vectorMap.get(key);
		const comfortable: ComfortableLevel = comfortableLevels.get(key) ?? { level: null, restockCount: 0, alertThreshold: null };
		forecast.push({ referenceId: refId, referenceType: "ingredient", name, currentStock, displayUnit: (row.preferred_display_unit as string) ?? null, gramsPerUnit: (row.grams_per_unit as number) ?? null, hoursUntilEmpty: walkForward(currentStock, vector, nowSlot), comfortableLevel: comfortable.level, restockCount: comfortable.restockCount, status: getStockStatus(currentStock, comfortable, row.low_threshold as number | null) });
	}

	for (const row of componentRes.data || []) {
		if ((row as any).components?.prep_ahead === false) continue;
		const refId = row.location_component_id as number;
		const currentStock = (row.current_quantity_grams as number) ?? 0;
		const name = (row as any).components?.name ?? `Component ${refId}`;
		const key = `component:${refId}`;
		const vector = vectorMap.get(key);
		const comfortable: ComfortableLevel = comfortableLevels.get(key) ?? { level: null, restockCount: 0, alertThreshold: null };
		forecast.push({ referenceId: refId, referenceType: "component", name, currentStock, displayUnit: (row.preferred_display_unit as string) ?? null, gramsPerUnit: (row.grams_per_unit as number) ?? null, hoursUntilEmpty: walkForward(currentStock, vector, nowSlot), comfortableLevel: comfortable.level, restockCount: comfortable.restockCount, status: getStockStatus(currentStock, comfortable, row.low_threshold as number | null) });
	}

	const statusOrder: Record<string, number> = { red: 0, yellow: 1, green: 2 };
	forecast.sort((a, b) => {
		const s = statusOrder[a.status] - statusOrder[b.status];
		if (s !== 0) return s;
		return (a.hoursUntilEmpty ?? Infinity) - (b.hoursUntilEmpty ?? Infinity);
	});

	return c.json({ forecast });
});

app.get("/analytics/:locationId", async (c) => {
	const locationId = parseInt(c.req.param("locationId"));
	const [confidenceMap, vectorRes] = await Promise.all([
		computeConfidenceForLocation(locationId),
		supabase.from("usage_vectors").select("reference_type, reference_id, vector").eq("location_id", locationId),
	]);

	const confidence: Record<string, { score: number | null; verified: boolean; correctionCount: number }> = {};
	for (const [key, val] of confidenceMap) confidence[key] = val;

	const vectors: Record<string, number[]> = {};
	for (const v of vectorRes.data || []) vectors[`${v.reference_type}:${v.reference_id}`] = v.vector as number[];

	return c.json({ confidence, vectors });
});

type UnitTarget = { kind: "ingredient" | "component"; parentId: number };

function resolveUnitTarget(body: any): UnitTarget | { error: string } {
	const isComponent = Number(body.locationComponentId) > 0;
	const isIngredient = Number(body.locationIngredientId) > 0;
	if (isComponent === isIngredient) return { error: "Send exactly one of locationIngredientId or locationComponentId" };
	return isComponent
		? { kind: "component", parentId: Number(body.locationComponentId) }
		: { kind: "ingredient", parentId: Number(body.locationIngredientId) };
}

const UNIT_TABLES = {
	ingredient: { units: "location_ingredient_units", parent: "location_ingredients", parentId: "location_ingredient_id", fk: "location_ingredient_id" },
	component: { units: "location_component_units", parent: "location_components", parentId: "location_component_id", fk: "location_component_id" },
} as const;

async function syncParentDefault(t: UnitTarget) {
	const cfg = UNIT_TABLES[t.kind];
	const { data: def } = await supabase.from(cfg.units as any).select("name, grams_per_unit").eq(cfg.fk, t.parentId).eq("is_default", true).maybeSingle();
	if (!def) return;
	await supabase.from(cfg.parent as any).update({ preferred_display_unit: (def as any).name, grams_per_unit: (def as any).grams_per_unit }).eq(cfg.parentId, t.parentId);
}

app.post("/setup-unit", async (c) => {
	const body = await c.req.json();
	const { unitName, gramsPerUnit } = body;
	if (!unitName || !gramsPerUnit || gramsPerUnit <= 0) return c.json({ error: "unitName and gramsPerUnit (>0) required" }, 400);
	const t = resolveUnitTarget(body);
	if ("error" in t) return c.json(t, 400);
	const cfg = UNIT_TABLES[t.kind];
	await (supabase.from(cfg.units as any) as any).update({ is_default: false }).eq(cfg.fk, t.parentId);
	const { error: upErr } = await (supabase.from(cfg.units as any) as any).upsert({ [cfg.fk]: t.parentId, name: unitName, grams_per_unit: gramsPerUnit, is_default: true, source: "manual", updated_at: new Date().toISOString() }, { onConflict: `${cfg.fk},name` });
	if (upErr) return c.json({ error: upErr.message }, 500);
	await syncParentDefault(t);
	return c.json({ success: true, unitName, gramsPerUnit });
});

app.get("/units", async (c) => {
	const t = resolveUnitTarget(c.req.query());
	if ("error" in t) return c.json(t, 400);
	const cfg = UNIT_TABLES[t.kind];
	const { data, error } = await (supabase.from(cfg.units as any) as any).select("id, name, grams_per_unit, is_default, source").eq(cfg.fk, t.parentId).order("is_default", { ascending: false }).order("name", { ascending: true });
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ units: data ?? [] });
});

app.post("/units", async (c) => {
	const body = await c.req.json();
	const { unitName, gramsPerUnit, source } = body;
	if (!unitName || !gramsPerUnit || gramsPerUnit <= 0) return c.json({ error: "unitName and gramsPerUnit (>0) required" }, 400);
	const t = resolveUnitTarget(body);
	if ("error" in t) return c.json(t, 400);
	const cfg = UNIT_TABLES[t.kind];
	const { count } = await (supabase.from(cfg.units as any) as any).select("id", { count: "exact", head: true }).eq(cfg.fk, t.parentId);
	const makeDefault = !count || count === 0;
	const { data, error } = await (supabase.from(cfg.units as any) as any).upsert({ [cfg.fk]: t.parentId, name: unitName, grams_per_unit: gramsPerUnit, is_default: makeDefault, source: source === "ai_suggested" ? "ai_suggested" : "manual", updated_at: new Date().toISOString() }, { onConflict: `${cfg.fk},name` }).select("id, name, grams_per_unit, is_default, source").maybeSingle();
	if (error) return c.json({ error: error.message }, 500);
	if (makeDefault) await syncParentDefault(t);
	return c.json({ unit: data });
});

app.post("/units/default", async (c) => {
	const body = await c.req.json();
	const { unitId } = body;
	const t = resolveUnitTarget(body);
	if ("error" in t) return c.json(t, 400);
	if (!unitId) return c.json({ error: "unitId required" }, 400);
	const cfg = UNIT_TABLES[t.kind];
	await (supabase.from(cfg.units as any) as any).update({ is_default: false }).eq(cfg.fk, t.parentId);
	const { error } = await (supabase.from(cfg.units as any) as any).update({ is_default: true }).eq("id", Number(unitId)).eq(cfg.fk, t.parentId);
	if (error) return c.json({ error: error.message }, 500);
	await syncParentDefault(t);
	return c.json({ success: true });
});

app.delete("/units/:id", async (c) => {
	const t = resolveUnitTarget(c.req.query());
	if ("error" in t) return c.json(t, 400);
	const cfg = UNIT_TABLES[t.kind];
	const { data: row } = await (supabase.from(cfg.units as any) as any).select("is_default").eq("id", Number(c.req.param("id"))).eq(cfg.fk, t.parentId).maybeSingle();
	if (!row) return c.json({ error: "Unit not found" }, 404);
	if ((row as any).is_default) return c.json({ error: "Cannot delete the default unit. Set another as default first." }, 400);
	const { error } = await (supabase.from(cfg.units as any) as any).delete().eq("id", Number(c.req.param("id")));
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ success: true });
});

app.delete("/ingredients/:locationIngredientId", async (c) => {
	const id = Number(c.req.param("locationIngredientId"));
	if (!id) return c.json({ error: "locationIngredientId required" }, 400);
	await supabase.from("location_ingredient_units").delete().eq("location_ingredient_id", id);
	await supabase.from("inventory_transactions").delete().eq("reference_type", "ingredient").eq("reference_id", id);
	await supabase.from("usage_vectors").delete().eq("reference_type", "ingredient").eq("reference_id", id);
	const { error } = await supabase.from("location_ingredients").delete().eq("location_ingredient_id", id);
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ success: true });
});

app.delete("/components/:locationComponentId", async (c) => {
	const id = Number(c.req.param("locationComponentId"));
	if (!id) return c.json({ error: "locationComponentId required" }, 400);
	await supabase.from("location_component_units").delete().eq("location_component_id", id);
	await supabase.from("inventory_transactions").delete().eq("reference_type", "component").eq("reference_id", id);
	await supabase.from("usage_vectors").delete().eq("reference_type", "component").eq("reference_id", id);
	const { error } = await supabase.from("location_components").delete().eq("location_component_id", id);
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ success: true });
});

app.post("/components/notify-added", async (c) => {
	const { locationComponentId, componentId, componentName, locationId, franchiseId } = await c.req.json();
	if (!locationComponentId || !componentId || !componentName || !locationId || !franchiseId) {
		return c.json({ error: "locationComponentId, componentId, componentName, locationId, franchiseId required" }, 400);
	}
	const { count } = await supabase.from("component_ingredients").select("component_id", { count: "exact", head: true }).eq("component_id", Number(componentId));
	if ((count ?? 0) > 0) return c.json({ success: true, skipped: "prepped" });
	notifyZorgoEvent("inventory.component_added", Number(franchiseId), { location_component_id: Number(locationComponentId), component_name: String(componentName), location_id: Number(locationId) }, Number(locationId));
	return c.json({ success: true });
});

app.post("/ingredients/notify-added", async (c) => {
	const { locationIngredientId, ingredientName, locationId, franchiseId } = await c.req.json();
	if (!locationIngredientId || !ingredientName || !locationId || !franchiseId) {
		return c.json({ error: "locationIngredientId, ingredientName, locationId, franchiseId required" }, 400);
	}
	notifyZorgoEvent("inventory.ingredient_added", Number(franchiseId), { location_ingredient_id: Number(locationIngredientId), ingredient_name: String(ingredientName), location_id: Number(locationId) }, Number(locationId));
	return c.json({ success: true });
});

export default app;
