import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { supabase } from "../utils/supabase";
import { API_BASE_URL } from "../constants";
import type {
	InventoryTransaction,
	InventoryReferenceType,
	InventoryTransactionType,
} from "../interfaces";

interface StockItem {
	referenceId: number;
	referenceType: InventoryReferenceType;
	name: string;
	currentQuantity: number;
	lowThreshold: number;
	displayUnit?: string;
}

export interface ConfidenceEntry {
	key: string;
	referenceType: string;
	referenceId: number;
	score: number | null;
	verified: boolean;
	correctionCount: number;
}

export interface AnalyticsData {
	confidence: ConfidenceEntry[];
	vectors: Record<string, number[]>;
}

export interface UnitOption {
	id: number;
	name: string;
	grams_per_unit: number;
	is_default: boolean;
	source: "manual" | "ai_suggested";
}

export interface ForecastItem {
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

interface InventoryState {
	stock: StockItem[];
	transactions: InventoryTransaction[];
	forecast: ForecastItem[];
	analytics: AnalyticsData | null;
	stockLoading: boolean;
	transactionsLoading: boolean;
	forecastLoading: boolean;
	analyticsLoading: boolean;
	ingredientListVersion: number;
	componentListVersion: number;

	notifyIngredientAdded: (params: {
		locationIngredientId: number;
		ingredientName: string;
		locationId: number;
		franchiseId: number;
	}) => Promise<void>;
	bumpIngredientList: () => void;
	bumpComponentList: () => void;

	deleteLocationIngredient: (params: {
		locationIngredientId: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;

	deleteLocationComponent: (params: {
		locationComponentId: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;

	notifyComponentAdded: (params: {
		locationComponentId: number;
		componentId: number;
		componentName: string;
		locationId: number;
		franchiseId: number;
	}) => Promise<void>;

	devRunNudging: (locationId: number) => Promise<{ ok: boolean; updated?: number; skipped?: number; error?: string }>;
	devSimulateOrder: (params: {
		locationId: number;
		itemId: number;
		quantity: number;
	}) => Promise<{ ok: boolean; orderId?: number; itemName?: string; quantity?: number; error?: string }>;

	fetchStock: (locationId: number) => Promise<void>;
	fetchForecast: (locationId: number) => Promise<void>;
	fetchAnalytics: (locationId: number) => Promise<void>;
	fetchTransactions: (locationId: number, filters?: {
		referenceType?: InventoryReferenceType;
		referenceId?: number;
		limit?: number;
	}) => Promise<void>;

	submitTransaction: (params: {
		locationId: number;
		franchiseId: number;
		referenceType: InventoryReferenceType;
		referenceId: number;
		referenceName: string;
		transactionType: InventoryTransactionType;
		quantityChange: number;
		displayUnit?: string;
		notes?: string;
		quantityUnits?: number;
	}) => Promise<{ currentStock: number } | null>;

	submitCorrection: (params: {
		locationId: number;
		franchiseId: number;
		referenceType: InventoryReferenceType;
		referenceId: number;
		referenceName: string;
		newStockLevel: number;
		displayUnit?: string;
		notes?: string;
		quantityUnits?: number;
	}) => Promise<{ currentStock: number } | null>;

	setupUnit: (params: {
		locationIngredientId: number;
		unitName: string;
		gramsPerUnit: number;
		locationId: number;
	}) => Promise<boolean>;

	setupComponentUnit: (params: {
		locationComponentId: number;
		unitName: string;
		gramsPerUnit: number;
		locationId: number;
	}) => Promise<boolean>;

	listUnits: (params: {
		locationIngredientId?: number;
		locationComponentId?: number;
	}) => Promise<UnitOption[]>;

	addUnit: (params: {
		locationIngredientId?: number;
		locationComponentId?: number;
		unitName: string;
		gramsPerUnit: number;
		locationId: number;
	}) => Promise<UnitOption | null>;

	setDefaultUnit: (params: {
		locationIngredientId?: number;
		locationComponentId?: number;
		unitId: number;
		locationId: number;
	}) => Promise<boolean>;

	deleteUnit: (params: {
		locationIngredientId?: number;
		locationComponentId?: number;
		unitId: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;

	setLowThreshold: (params: {
		locationId: number;
		referenceType: InventoryReferenceType;
		referenceId: number;
		lowThreshold: number | null;
	}) => Promise<{ ok: boolean; error?: string }>;

	estimateUnit: (params: {
		name: string;
		packaging: string;
	}) => Promise<{
		ok: boolean;
		candidates?: Array<{ unitName: string; gramsPerUnit: number }>;
		error?: string;
	}>;

	estimateServings: (params: {
		itemName: string;
		componentId: number;
	}) => Promise<{
		ok: boolean;
		candidates?: Array<{ servingsPerItem: number; reasoning?: string }>;
		componentName?: string;
		gramsPerServing?: number;
		error?: string;
	}>;

	saveComponentIngredients: (params: {
		franchiseId: number;
		componentId: number;
		componentName: string;
		ingredients: { ingredientId: number; name: string; gramsPerServing?: number }[];
	}) => Promise<{ saved: number; pendingAiEstimate: number } | null>;

	saveItemRecipe: (params: {
		itemId: number;
		rows: { componentId: number; servingsPerItem: number }[];
	}) => Promise<{ ok: boolean; saved?: number; error?: string }>;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
	const { data } = await supabase.auth.getSession();
	const token = data.session?.access_token;
	return {
		"Content-Type": "application/json",
		...(token ? { Authorization: `Bearer ${token}` } : {}),
	};
}

const CAS_RETRY_LIMIT = 2;
const CAS_RETRY_DELAY_MS = 500;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const useInventoryStore = create<InventoryState>()(
	devtools(
		immer((set, get) => ({
			stock: [],
			transactions: [],
			forecast: [],
			analytics: null,
			stockLoading: false,
			transactionsLoading: false,
			forecastLoading: false,
			analyticsLoading: false,
			ingredientListVersion: 0,
			componentListVersion: 0,

			bumpIngredientList: () => set((s) => ({ ingredientListVersion: s.ingredientListVersion + 1 })),
			bumpComponentList: () => set((s) => ({ componentListVersion: s.componentListVersion + 1 })),

			deleteLocationIngredient: async ({ locationIngredientId, locationId }) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(
						`${API_BASE_URL}/inventory/ingredients/${locationIngredientId}`,
						{ method: "DELETE", headers },
					);
					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						return { ok: false, error: body?.error || `HTTP ${res.status}` };
					}
					set((s) => {
						s.forecast = s.forecast.filter(
							(f: any) => f.location_ingredient_id !== locationIngredientId,
						);
						s.ingredientListVersion += 1;
					}, false, "deleteLocationIngredient/done");
					void get().fetchForecast(locationId);
					return { ok: true };
				} catch (err: any) {
					return { ok: false, error: err?.message || "Network error" };
				}
			},

			deleteLocationComponent: async ({ locationComponentId, locationId }) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(
						`${API_BASE_URL}/inventory/components/${locationComponentId}`,
						{ method: "DELETE", headers },
					);
					if (!res.ok) {
						const body = await res.json().catch(() => ({}));
						return { ok: false, error: body?.error || `HTTP ${res.status}` };
					}
					set((s) => {
						s.forecast = s.forecast.filter(
							(f: any) => f.location_component_id !== locationComponentId,
						);
						s.componentListVersion += 1;
					}, false, "deleteLocationComponent/done");
					void get().fetchForecast(locationId);
					return { ok: true };
				} catch (err: any) {
					return { ok: false, error: err?.message || "Network error" };
				}
			},

			devRunNudging: async (locationId) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/dev/run-nudging`, {
						method: "POST",
						headers,
						body: JSON.stringify({ locationId }),
					});
					const body = await res.json().catch(() => ({}));
					if (!res.ok) return { ok: false, error: body?.error || `HTTP ${res.status}` };
					return { ok: true, updated: body.updated, skipped: body.skipped };
				} catch (err: any) {
					return { ok: false, error: err?.message || "Network error" };
				}
			},

			devSimulateOrder: async ({ locationId, itemId, quantity }) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/dev/simulate-order`, {
						method: "POST",
						headers,
						body: JSON.stringify({ locationId, itemId, quantity }),
					});
					const body = await res.json().catch(() => ({}));
					if (!res.ok) return { ok: false, error: body?.error || `HTTP ${res.status}` };
					void get().fetchForecast(locationId);
					return { ok: true, orderId: body.orderId, itemName: body.itemName, quantity: body.quantity };
				} catch (err: any) {
					return { ok: false, error: err?.message || "Network error" };
				}
			},

			notifyComponentAdded: async (params) => {
				try {
					const headers = await getAuthHeaders();
					await fetch(`${API_BASE_URL}/inventory/components/notify-added`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
				} catch (err) {
					console.error("[INVENTORY STORE] notifyComponentAdded error:", err);
				}
			},

			notifyIngredientAdded: async (params) => {
				try {
					const headers = await getAuthHeaders();
					await fetch(`${API_BASE_URL}/inventory/ingredients/notify-added`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
				} catch (err) {
					console.error("[INVENTORY STORE] notifyIngredientAdded error:", err);
				}
			},

			fetchForecast: async (locationId: number) => {
				set((s) => { s.forecastLoading = true; }, false, "fetchForecast/start");
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/forecast/${locationId}`, { headers });
					if (!res.ok) {
						set((s) => { s.forecastLoading = false; }, false, "fetchForecast/error");
						return;
					}
					const data = await res.json();
					set((s) => {
						s.forecast = data.forecast || [];
						s.forecastLoading = false;
					}, false, "fetchForecast/done");
				} catch {
					set((s) => { s.forecastLoading = false; }, false, "fetchForecast/error");
				}
			},

			fetchAnalytics: async (locationId: number) => {
				set((s) => { s.analyticsLoading = true; }, false, "fetchAnalytics/start");
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/analytics/${locationId}`, { headers });
					if (!res.ok) {
						set((s) => { s.analyticsLoading = false; }, false, "fetchAnalytics/error");
						return;
					}
					const data = await res.json();
					const entries: ConfidenceEntry[] = [];
					for (const [key, val] of Object.entries(data.confidence || {})) {
						const [refType, refId] = key.split(":");
						if (!refType || !refId) continue;
						const v = val as { score: number | null; verified: boolean; correctionCount: number };
						entries.push({
							key,
							referenceType: refType,
							referenceId: parseInt(refId),
							score: v.score,
							verified: v.verified,
							correctionCount: v.correctionCount,
						});
					}
					set((s) => {
						s.analytics = { confidence: entries, vectors: data.vectors || {} };
						s.analyticsLoading = false;
					}, false, "fetchAnalytics/done");
				} catch {
					set((s) => { s.analyticsLoading = false; }, false, "fetchAnalytics/error");
				}
			},

			fetchStock: async (locationId: number) => {
				set((s) => { s.stockLoading = true; }, false, "fetchStock/start");
				try {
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

					set((s) => {
						s.stock = items;
						s.stockLoading = false;
					}, false, "fetchStock/done");
				} catch (err) {
					console.error("[INVENTORY STORE] fetchStock error:", err);
					set((s) => { s.stockLoading = false; }, false, "fetchStock/error");
				}
			},

			fetchTransactions: async (locationId, filters) => {
				set((s) => { s.transactions = []; s.transactionsLoading = true; }, false, "fetchTransactions/start");
				try {
					let query = supabase
						.from("inventory_transactions")
						.select("*")
						.eq("location_id", locationId)
						.order("created_at", { ascending: false })
						.limit(filters?.limit ?? 50);

					if (filters?.referenceType) {
						query = query.eq("reference_type", filters.referenceType);
					}
					if (filters?.referenceId !== undefined) {
						query = query.eq("reference_id", filters.referenceId);
					}

					const { data, error } = await query;
					if (error) console.error("[INVENTORY STORE] fetch transactions error:", error);

					set((s) => {
						s.transactions = (data as InventoryTransaction[]) || [];
						s.transactionsLoading = false;
					}, false, "fetchTransactions/done");
				} catch (err) {
					console.error("[INVENTORY STORE] fetch transactions error:", err);
					set((s) => { s.transactionsLoading = false; }, false, "fetchTransactions/error");
				}
			},

			submitTransaction: async (params) => {
				for (let attempt = 0; attempt <= CAS_RETRY_LIMIT; attempt++) {
					try {
						const headers = await getAuthHeaders();
						const res = await fetch(`${API_BASE_URL}/inventory/transaction`, {
							method: "POST",
							headers,
							body: JSON.stringify(params),
						});

						if (res.status === 409 && attempt < CAS_RETRY_LIMIT) {
							await sleep(CAS_RETRY_DELAY_MS);
							continue;
						}

						if (!res.ok) {
							const err = await res.json();
							console.error("[INVENTORY STORE] transaction error:", err);
							return null;
						}

						const data = await res.json();
						get().fetchStock(params.locationId);
						return data;
					} catch (err) {
						console.error("[INVENTORY STORE] transaction error:", err);
						return null;
					}
				}
				return null;
			},

			submitCorrection: async (params) => {
				const body = {
					locationId: params.locationId,
					franchiseId: params.franchiseId,
					referenceType: params.referenceType,
					referenceId: params.referenceId,
					referenceName: params.referenceName,
					transactionType: "manual_correction",
					newStockLevel: params.newStockLevel,
					displayUnit: params.displayUnit,
					notes: params.notes,
					quantityUnits: params.quantityUnits,
				};

				for (let attempt = 0; attempt <= CAS_RETRY_LIMIT; attempt++) {
					try {
						const headers = await getAuthHeaders();
						const res = await fetch(`${API_BASE_URL}/inventory/transaction`, {
							method: "POST",
							headers,
							body: JSON.stringify(body),
						});

						if (res.status === 409 && attempt < CAS_RETRY_LIMIT) {
							await sleep(CAS_RETRY_DELAY_MS);
							continue;
						}

						if (!res.ok) {
							const err = await res.json();
							console.error("[INVENTORY STORE] correction error:", err);
							return null;
						}

						const data = await res.json();
						get().fetchStock(params.locationId);
						return data;
					} catch (err) {
						console.error("[INVENTORY STORE] correction error:", err);
						return null;
					}
				}
				return null;
			},

			setupUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/setup-unit`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationIngredientId: params.locationIngredientId,
							unitName: params.unitName,
							gramsPerUnit: params.gramsPerUnit,
						}),
					});
					if (!res.ok) return false;
					await get().fetchForecast(params.locationId);
					return true;
				} catch {
					return false;
				}
			},

			setupComponentUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/setup-unit`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationComponentId: params.locationComponentId,
							unitName: params.unitName,
							gramsPerUnit: params.gramsPerUnit,
						}),
					});
					if (!res.ok) return false;
					await get().fetchForecast(params.locationId);
					return true;
				} catch {
					return false;
				}
			},

			listUnits: async ({ locationIngredientId, locationComponentId }) => {
				try {
					const headers = await getAuthHeaders();
					const qs = new URLSearchParams();
					if (locationIngredientId) qs.set("locationIngredientId", String(locationIngredientId));
					if (locationComponentId) qs.set("locationComponentId", String(locationComponentId));
					const res = await fetch(`${API_BASE_URL}/inventory/units?${qs.toString()}`, { headers });
					if (!res.ok) return [];
					const json = await res.json();
					return json.units ?? [];
				} catch {
					return [];
				}
			},

			addUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/units`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationIngredientId: params.locationIngredientId,
							locationComponentId: params.locationComponentId,
							unitName: params.unitName,
							gramsPerUnit: params.gramsPerUnit,
						}),
					});
					if (!res.ok) return null;
					const json = await res.json();
					await get().fetchForecast(params.locationId);
					return json.unit ?? null;
				} catch {
					return null;
				}
			},

			setDefaultUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/units/default`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationIngredientId: params.locationIngredientId,
							locationComponentId: params.locationComponentId,
							unitId: params.unitId,
						}),
					});
					if (!res.ok) return false;
					await get().fetchForecast(params.locationId);
					return true;
				} catch {
					return false;
				}
			},

			deleteUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const qs = new URLSearchParams();
					if (params.locationIngredientId) qs.set("locationIngredientId", String(params.locationIngredientId));
					if (params.locationComponentId) qs.set("locationComponentId", String(params.locationComponentId));
					const res = await fetch(`${API_BASE_URL}/inventory/units/${params.unitId}?${qs.toString()}`, {
						method: "DELETE",
						headers,
					});
					if (!res.ok) {
						const json = await res.json().catch(() => ({}));
						return { ok: false, error: json.error ?? "Failed to delete unit" };
					}
					await get().fetchForecast(params.locationId);
					return { ok: true };
				} catch (err: any) {
					return { ok: false, error: err?.message ?? "Failed to delete unit" };
				}
			},

			setLowThreshold: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/threshold`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
					if (!res.ok) {
						const err = await res.json().catch(() => ({}));
						return { ok: false, error: err?.error ?? "Failed to set threshold" };
					}
					await get().fetchForecast(params.locationId);
					return { ok: true };
				} catch (err: any) {
					return { ok: false, error: err?.message ?? "Failed to set threshold" };
				}
			},

			estimateUnit: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/estimate-unit`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
					if (!res.ok) {
						const err = await res.json().catch(() => ({}));
						return { ok: false, error: err?.error ?? "Failed to estimate unit" };
					}
					const json = await res.json();
					return { ok: true, candidates: json.candidates ?? [] };
				} catch (err: any) {
					return { ok: false, error: err?.message ?? "Failed to estimate unit" };
				}
			},

			estimateServings: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/estimate-servings`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
					if (!res.ok) {
						const err = await res.json().catch(() => ({}));
						return { ok: false, error: err?.error ?? "Failed to estimate servings" };
					}
					const json = await res.json();
					return {
						ok: true,
						candidates: json.candidates ?? [],
						componentName: json.componentName,
						gramsPerServing: json.gramsPerServing,
					};
				} catch (err: any) {
					return { ok: false, error: err?.message ?? "Failed to estimate servings" };
				}
			},

			saveComponentIngredients: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/component-ingredients`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});

					if (!res.ok) {
						const err = await res.json();
						console.error("[INVENTORY STORE] component-ingredients error:", err);
						return null;
					}

					return await res.json();
				} catch (err) {
					console.error("[INVENTORY STORE] component-ingredients error:", err);
					return null;
				}
			},

			saveItemRecipe: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/item-recipe`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});
					if (!res.ok) {
						const err = await res.json().catch(() => ({}));
						return { ok: false, error: err?.error ?? "Failed to save recipe" };
					}
					const json = await res.json();
					return { ok: true, saved: json.saved };
				} catch (err: any) {
					return { ok: false, error: err?.message ?? "Failed to save recipe" };
				}
			},
		})),
		{ name: "InventoryStore" },
	),
);

export default useInventoryStore;
