import { API_BASE_URL } from "../constants";
import { supabase } from "./supabase";
import { getAuthHeaders } from "./misc";
import type {
	AnalyticsData,
	Category,
	Component,
	ComponentType,
	ConfidenceEntry,
	ForecastItem,
	FranchiseIngredient,
	InventoryReferenceType,
	InventoryTransaction,
	ItemRecipeRow,
	RecipeComponentChoice,
	StockItem,
	UnitOption,
	ZorgoIngredient,
} from "../interfaces";

// ===== REST API =====

const CAS_RETRY_LIMIT = 2;
const CAS_RETRY_DELAY_MS = 500;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Single entry point for every `/inventory/*` REST call: injects auth headers,
 * optionally retries on the compare-and-swap 409 conflict, and parses an error
 * message out of the body when the response is not ok.
 */
async function inventoryFetch(
	path: string,
	init: RequestInit = {},
	opts: { retry409?: boolean } = {},
): Promise<{ res: Response; error?: string }> {
	const limit = opts.retry409 ? CAS_RETRY_LIMIT : 0;
	for (let attempt = 0; ; attempt++) {
		const headers = await getAuthHeaders();
		const res = await fetch(`${API_BASE_URL}${path}`, {
			...init,
			headers: { ...headers, ...(init.headers as Record<string, string>) },
		});
		if (res.status === 409 && attempt < limit) {
			await sleep(CAS_RETRY_DELAY_MS);
			continue;
		}
		if (res.ok) return { res };
		const body = await res.json().catch(() => ({}));
		return { res, error: body?.error || `HTTP ${res.status}` };
	}
}

const post = (path: string, body: unknown, opts?: { retry409?: boolean }) =>
	inventoryFetch(path, { method: "POST", body: JSON.stringify(body) }, opts);

/** Returns null on failure so callers can preserve the last good forecast. */
export async function fetchForecastData(locationId: number): Promise<ForecastItem[] | null> {
	const { res, error } = await inventoryFetch(`/inventory/forecast/${locationId}`);
	if (error) return null;
	const data = await res.json();
	return data.forecast || [];
}

export async function fetchAnalyticsData(locationId: number): Promise<AnalyticsData | null> {
	const { res, error } = await inventoryFetch(`/inventory/analytics/${locationId}`);
	if (error) return null;
	const data = await res.json();
	const confidence: ConfidenceEntry[] = [];
	for (const [key, val] of Object.entries(data.confidence || {})) {
		const [refType, refId] = key.split(":");
		if (!refType || !refId) continue;
		const v = val as { score: number | null; verified: boolean; correctionCount: number };
		confidence.push({
			key,
			referenceType: refType,
			referenceId: parseInt(refId),
			score: v.score,
			verified: v.verified,
			correctionCount: v.correctionCount,
		});
	}
	return { confidence, vectors: data.vectors || {} };
}

/** POST a stock movement (restock / correction / deduction). Returns the new stock or null. */
export async function postInventoryTransaction(
	body: Record<string, unknown>,
): Promise<{ currentStock: number } | null> {
	const { res, error } = await post("/inventory/transaction", body, { retry409: true });
	if (error) {
		console.error("[INVENTORY] transaction error:", error);
		return null;
	}
	return res.json();
}

export async function deleteLocationItem(params: {
	kind: InventoryReferenceType;
	id: number;
}): Promise<{ ok: boolean; error?: string }> {
	const segment = params.kind === "ingredient" ? "ingredients" : "components";
	const { error } = await inventoryFetch(`/inventory/${segment}/${params.id}`, {
		method: "DELETE",
	});
	return error ? { ok: false, error } : { ok: true };
}

export async function notifyItemAdded(
	kind: InventoryReferenceType,
	body: Record<string, unknown>,
): Promise<void> {
	const segment = kind === "ingredient" ? "ingredients" : "components";
	try {
		await post(`/inventory/${segment}/notify-added`, body);
	} catch (err) {
		console.error("[INVENTORY] notifyItemAdded error:", err);
	}
}

export async function setupDisplayUnit(params: {
	locationIngredientId?: number;
	locationComponentId?: number;
	unitName: string;
	gramsPerUnit: number;
}): Promise<boolean> {
	const { error } = await post("/inventory/setup-unit", {
		locationIngredientId: params.locationIngredientId,
		locationComponentId: params.locationComponentId,
		unitName: params.unitName,
		gramsPerUnit: params.gramsPerUnit,
	});
	return !error;
}

export async function listUnits(params: {
	locationIngredientId?: number;
	locationComponentId?: number;
}): Promise<UnitOption[]> {
	const qs = new URLSearchParams();
	if (params.locationIngredientId) qs.set("locationIngredientId", String(params.locationIngredientId));
	if (params.locationComponentId) qs.set("locationComponentId", String(params.locationComponentId));
	const { res, error } = await inventoryFetch(`/inventory/units?${qs.toString()}`);
	if (error) return [];
	const json = await res.json();
	return json.units ?? [];
}

export async function addUnit(params: {
	locationIngredientId?: number;
	locationComponentId?: number;
	unitName: string;
	gramsPerUnit: number;
}): Promise<UnitOption | null> {
	const { res, error } = await post("/inventory/units", {
		locationIngredientId: params.locationIngredientId,
		locationComponentId: params.locationComponentId,
		unitName: params.unitName,
		gramsPerUnit: params.gramsPerUnit,
	});
	if (error) return null;
	const json = await res.json();
	return json.unit ?? null;
}

export async function setDefaultUnit(params: {
	locationIngredientId?: number;
	locationComponentId?: number;
	unitId: number;
}): Promise<boolean> {
	const { error } = await post("/inventory/units/default", {
		locationIngredientId: params.locationIngredientId,
		locationComponentId: params.locationComponentId,
		unitId: params.unitId,
	});
	return !error;
}

export async function deleteUnit(params: {
	locationIngredientId?: number;
	locationComponentId?: number;
	unitId: number;
}): Promise<{ ok: boolean; error?: string }> {
	const qs = new URLSearchParams();
	if (params.locationIngredientId) qs.set("locationIngredientId", String(params.locationIngredientId));
	if (params.locationComponentId) qs.set("locationComponentId", String(params.locationComponentId));
	const { error } = await inventoryFetch(`/inventory/units/${params.unitId}?${qs.toString()}`, {
		method: "DELETE",
	});
	return error ? { ok: false, error } : { ok: true };
}

export async function estimateUnit(params: { name: string; packaging: string }): Promise<{
	ok: boolean;
	candidates?: Array<{ unitName: string; gramsPerUnit: number }>;
	error?: string;
}> {
	const { res, error } = await post("/inventory/estimate-unit", params);
	if (error) return { ok: false, error };
	const json = await res.json();
	return { ok: true, candidates: json.candidates ?? [] };
}

export async function estimateServings(params: { itemName: string; componentId: number }): Promise<{
	ok: boolean;
	candidates?: Array<{ servingsPerItem: number; reasoning?: string }>;
	componentName?: string;
	gramsPerServing?: number;
	error?: string;
}> {
	const { res, error } = await post("/inventory/estimate-servings", params);
	if (error) return { ok: false, error };
	const json = await res.json();
	return {
		ok: true,
		candidates: json.candidates ?? [],
		componentName: json.componentName,
		gramsPerServing: json.gramsPerServing,
	};
}

export async function saveItemRecipe(params: {
	itemId: number;
	rows: { componentId: number; servingsPerItem: number }[];
}): Promise<{ ok: boolean; saved?: number; error?: string }> {
	const { res, error } = await post("/inventory/item-recipe", params);
	if (error) return { ok: false, error };
	const json = await res.json();
	return { ok: true, saved: json.saved };
}

// ===== Supabase queries =====

/** Update a tracked item's low-stock threshold (single-column write, no backend needed). */
export async function setLowThreshold(params: {
	referenceType: InventoryReferenceType;
	referenceId: number;
	lowThreshold: number | null;
}): Promise<{ ok: boolean; error?: string }> {
	const table = params.referenceType === "ingredient" ? "location_ingredients" : "location_components";
	const idColumn =
		params.referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";
	const { error } = await supabase
		.from(table)
		.update({ low_threshold: params.lowThreshold })
		.eq(idColumn, params.referenceId);
	return error ? { ok: false, error: error.message } : { ok: true };
}

export async function fetchStockRows(locationId: number): Promise<StockItem[]> {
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

	const items: StockItem[] = [];
	for (const row of ingredientRes.data || []) {
		items.push({
			referenceId: row.location_ingredient_id,
			referenceType: "ingredient",
			name: (row as any).ingredients?.zorgo_ingredients?.name ?? `Ingredient ${row.ingredient_id}`,
			currentQuantity: row.current_quantity ?? 0,
			lowThreshold: row.low_threshold ?? 0,
			displayUnit: row.preferred_display_unit,
		});
	}
	for (const row of componentRes.data || []) {
		items.push({
			referenceId: row.location_component_id,
			referenceType: "component",
			name: (row as any).components?.name ?? `Component ${row.component_id}`,
			currentQuantity: row.current_quantity_grams ?? 0,
			lowThreshold: row.low_threshold ?? 0,
		});
	}
	return items;
}

export async function fetchTransactionRows(
	locationId: number,
	filters?: { referenceType?: InventoryReferenceType; referenceId?: number; limit?: number },
): Promise<InventoryTransaction[]> {
	let query = supabase
		.from("inventory_transactions")
		.select("*")
		.eq("location_id", locationId)
		.order("created_at", { ascending: false })
		.limit(filters?.limit ?? 50);

	if (filters?.referenceType) query = query.eq("reference_type", filters.referenceType);
	if (filters?.referenceId !== undefined) query = query.eq("reference_id", filters.referenceId);

	const { data, error } = await query;
	if (error) console.error("[INVENTORY] fetchTransactionRows error:", error);
	return (data as InventoryTransaction[]) || [];
}

export async function fetchZorgoIngredients(): Promise<ZorgoIngredient[]> {
	const { data } = await supabase
		.from("zorgo_ingredients")
		.select("id, name")
		.order("name", { ascending: true });
	return (data ?? []) as ZorgoIngredient[];
}

export async function fetchLocationIngredients(params: {
	franchiseId: number;
	locationId: number;
}): Promise<FranchiseIngredient[]> {
	const { data: liRows } = await supabase
		.from("location_ingredients")
		.select("ingredient_id")
		.eq("location_id", params.locationId);
	const trackedIds = new Set((liRows ?? []).map((r: { ingredient_id: number }) => r.ingredient_id));

	const { data } = await supabase
		.from("ingredients")
		.select("id, zorgo_ingredient_id, zorgo_ingredients(name)")
		.eq("franchise_id", params.franchiseId)
		.order("id", { ascending: true });

	return (data ?? [])
		.filter((row: any) => trackedIds.has(row.id))
		.map((row: any) => ({
			id: row.id,
			name: row.zorgo_ingredients?.name ?? `Ingredient ${row.id}`,
			zorgo_ingredient_id: row.zorgo_ingredient_id,
		}));
}

export async function fetchTrackedComponentIds(locationId: number): Promise<Set<number>> {
	const { data } = await supabase
		.from("location_components")
		.select("component_id")
		.eq("location_id", locationId);
	return new Set((data ?? []).map((r: { component_id: number }) => r.component_id));
}

export async function fetchItemRecipe(params: {
	itemId: number;
	franchiseId: number;
}): Promise<{ rows: ItemRecipeRow[]; choices: RecipeComponentChoice[] }> {
	const [recipeRes, componentsRes] = await Promise.all([
		supabase
			.from("item_components")
			.select("component_id, servings_per_item, components(id, name)")
			.eq("item_id", params.itemId),
		supabase
			.from("components")
			.select("id, name, prep_ahead")
			.eq("franchise_id", params.franchiseId)
			.order("name"),
	]);

	const rows: ItemRecipeRow[] = (recipeRes.data ?? [])
		.map((r: any) => ({
			componentId: r.component_id,
			componentName: r.components?.name ?? `#${r.component_id}`,
			servingsPerItem: Number(r.servings_per_item) || 0,
		}))
		.sort((a: ItemRecipeRow, b: ItemRecipeRow) => a.componentName.localeCompare(b.componentName));

	return { rows, choices: (componentsRes.data ?? []) as RecipeComponentChoice[] };
}

/** Resolve (or create) the franchise ingredient, then attach it to the location. */
export async function linkIngredientToLocation(params: {
	zorgoIngredientId: number;
	franchiseId: number;
	locationId: number;
}): Promise<{ ok: boolean; error?: string; locationIngredientId?: number }> {
	try {
		const { data: existing } = await supabase
			.from("ingredients")
			.select("id")
			.eq("franchise_id", params.franchiseId)
			.eq("zorgo_ingredient_id", params.zorgoIngredientId)
			.maybeSingle();

		let ingredientId = existing?.id ?? null;
		if (!ingredientId) {
			const { data: created, error: createErr } = await supabase
				.from("ingredients")
				.insert({
					franchise_id: params.franchiseId,
					zorgo_ingredient_id: params.zorgoIngredientId,
					is_processed: false,
				})
				.select("id")
				.single();
			if (createErr || !created) {
				return { ok: false, error: createErr?.message ?? "Failed to create ingredient record." };
			}
			ingredientId = created.id;
		}

		const { data: existingLi } = await supabase
			.from("location_ingredients")
			.select("location_ingredient_id")
			.eq("location_id", params.locationId)
			.eq("ingredient_id", ingredientId)
			.maybeSingle();
		if (existingLi) {
			return { ok: false, error: "This ingredient is already tracked at this location." };
		}

		const { data: createdLi, error: liErr } = await supabase
			.from("location_ingredients")
			.insert({
				location_id: params.locationId,
				ingredient_id: ingredientId,
				current_quantity: 0,
				low_threshold: 0,
			})
			.select("location_ingredient_id")
			.single();
		if (liErr || !createdLi) {
			return { ok: false, error: "Failed to add ingredient to location." };
		}

		return { ok: true, locationIngredientId: createdLi.location_ingredient_id };
	} catch (err: any) {
		return { ok: false, error: err?.message ?? "Something went wrong." };
	}
}

export async function trackComponentAtLocation(params: {
	componentId: number;
	locationId: number;
}): Promise<{ ok: boolean; error?: string; locationComponentId?: number }> {
	try {
		const { data: created, error: createErr } = await supabase
			.from("location_components")
			.insert({
				location_id: params.locationId,
				component_id: params.componentId,
				current_quantity_grams: 0,
				low_threshold: 0,
			})
			.select("location_component_id")
			.single();
		if (createErr || !created) {
			return { ok: false, error: createErr?.message ?? "Failed to add component to location." };
		}
		return { ok: true, locationComponentId: created.location_component_id };
	} catch (err: any) {
		return { ok: false, error: err?.message ?? "Something went wrong." };
	}
}

/** Franchise component catalog + item_components recipe rows. */
export async function loadFranchiseComponents(franchiseId: number) {
	const [
		{ data: components, error: cErr },
		{ data: types, error: tErr },
		{ data: itemComponents, error: icErr },
	] = await Promise.all([
		supabase
			.from("components")
			.select("*")
			.eq("franchise_id", franchiseId)
			.order("id", { ascending: true }),
		supabase.from("component_types").select("*").order("id", { ascending: true }),
		supabase
			.from("item_components")
			.select("item_id, component_id, servings_per_item, components!inner(franchise_id)")
			.eq("components.franchise_id", franchiseId),
	]);
	if (cErr) console.error("[INVENTORY] loadFranchiseComponents components error:", cErr);
	if (tErr) console.error("[INVENTORY] loadFranchiseComponents types error:", tErr);
	if (icErr) console.error("[INVENTORY] loadFranchiseComponents item_components error:", icErr);
	return {
		components: (components ?? []) as Component[],
		componentTypes: (types ?? []) as ComponentType[],
		itemComponents: (itemComponents ?? []).map((row: any) => ({
			item_id: row.item_id as number,
			component_id: row.component_id as number,
			servings_per_item: Number(row.servings_per_item) || 1,
		})),
	};
}

export async function fetchFranchiseCategories(franchiseId: number): Promise<Category[]> {
	const { data, error } = await supabase
		.from("categories")
		.select("*")
		.eq("franchise_id", franchiseId)
		.order("name");
	if (error) console.error("[INVENTORY] fetchFranchiseCategories error:", error);
	return (data ?? []) as Category[];
}

export async function insertComponent(
	franchiseId: number,
	component: Component,
): Promise<Component | null> {
	const { data, error } = await supabase
		.from("components")
		.insert({ ...component, franchise_id: franchiseId, id: undefined })
		.select()
		.single();
	if (error || !data) {
		console.error("[INVENTORY] insertComponent error:", error);
		return null;
	}
	return data as Component;
}

export async function updateComponentRow(
	franchiseId: number,
	component: Component,
): Promise<Component | null> {
	const { data, error } = await supabase
		.from("components")
		.update(component)
		.eq("id", component.id)
		.eq("franchise_id", franchiseId)
		.select("*")
		.single();
	if (error || !data) {
		console.error("[INVENTORY] updateComponentRow error:", error);
		return null;
	}
	return data as Component;
}

export async function deleteComponentRow(franchiseId: number, componentId: number): Promise<boolean> {
	const { error } = await supabase
		.from("components")
		.delete()
		.eq("id", componentId)
		.eq("franchise_id", franchiseId);
	return !error;
}
