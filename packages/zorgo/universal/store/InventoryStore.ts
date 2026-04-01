import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { supabase } from "../utils/supabase";
import { API_BASE_URL } from "../constants";
import { useLocationStore } from "./LocationStore";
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

interface InventoryState {
	stock: StockItem[];
	transactions: InventoryTransaction[];
	loading: boolean;

	fetchStock: (locationId: number) => Promise<void>;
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
	}) => Promise<{ currentStock: number } | null>;

	saveComponentIngredients: (params: {
		franchiseId: number;
		componentId: number;
		componentName: string;
		ingredients: { ingredientId: number; name: string; gramsPerServing?: number }[];
	}) => Promise<{ saved: number; pendingAiEstimate: number } | null>;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
	const { data } = await supabase.auth.getSession();
	const token = data.session?.access_token;
	return {
		"Content-Type": "application/json",
		...(token ? { Authorization: `Bearer ${token}` } : {}),
	};
}

const useInventoryStore = create<InventoryState>()(
	devtools(
		immer((set, get) => ({
			stock: [],
			transactions: [],
			loading: false,

			fetchStock: async (locationId: number) => {
				set((s) => { s.loading = true; }, false, "fetchStock/start");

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
					s.loading = false;
				}, false, "fetchStock/done");
			},

			fetchTransactions: async (locationId, filters) => {
				set((s) => { s.loading = true; }, false, "fetchTransactions/start");

				let query = supabase
					.from("inventory_transactions")
					.select("*")
					.eq("location_id", locationId)
					.order("created_at", { ascending: false })
					.limit(filters?.limit ?? 50);

				if (filters?.referenceType) {
					query = query.eq("reference_type", filters.referenceType);
				}
				if (filters?.referenceId) {
					query = query.eq("reference_id", filters.referenceId);
				}

				const { data, error } = await query;

				if (error) {
					console.error("[INVENTORY STORE] fetch transactions error:", error);
				}

				set((s) => {
					s.transactions = (data as InventoryTransaction[]) || [];
					s.loading = false;
				}, false, "fetchTransactions/done");
			},

			submitTransaction: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/transaction`, {
						method: "POST",
						headers,
						body: JSON.stringify(params),
					});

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
			},

			submitCorrection: async (params) => {
				try {
					const headers = await getAuthHeaders();
					const res = await fetch(`${API_BASE_URL}/inventory/transaction`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationId: params.locationId,
							franchiseId: params.franchiseId,
							referenceType: params.referenceType,
							referenceId: params.referenceId,
							referenceName: params.referenceName,
							transactionType: "manual_correction",
							newStockLevel: params.newStockLevel,
							displayUnit: params.displayUnit,
							notes: params.notes,
						}),
					});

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
		})),
		{ name: "InventoryStore" },
	),
);

export default useInventoryStore;
