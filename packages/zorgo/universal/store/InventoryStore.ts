import { create, type StoreApi, type UseBoundStore } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
	AnalyticsData,
	Category,
	Component,
	ComponentType,
	ForecastItem,
	InventoryReferenceType,
	InventoryTransaction,
	InventoryTransactionType,
	StockItem,
	UnitOption,
} from "../interfaces";
import {
	addUnit as addUnitApi,
	deleteLocationItem as deleteLocationItemApi,
	deleteUnit as deleteUnitApi,
	fetchAnalyticsData,
	fetchFranchiseCategories,
	fetchForecastData,
	fetchStockRows,
	fetchTransactionRows,
	insertComponent,
	linkIngredientToLocation,
	loadFranchiseComponents,
	notifyItemAdded,
	postInventoryTransaction,
	setDefaultUnit as setDefaultUnitApi,
	setLowThreshold as setLowThresholdApi,
	setupDisplayUnit as setupDisplayUnitApi,
	trackComponentAtLocation as trackComponentQuery,
	updateComponentRow,
	deleteComponentRow
} from "../utils/inventoryUtils";
import { useLocationStore } from "./LocationStore";

interface UnitTarget {
	locationIngredientId?: number;
	locationComponentId?: number;
	locationId: number;
}

interface InventoryState {
	stock: StockItem[];
	transactions: InventoryTransaction[];
	forecast: ForecastItem[];
	analytics: AnalyticsData | null;
	loading: boolean;
	ingredientListVersion: number;
	componentListVersion: number;
	components: Component[];
	componentTypes: ComponentType[];
	categories: Category[];
	itemComponents: { item_id: number; component_id: number; servings_per_item: number }[];
	componentsLoaded: boolean;
	logLevel: number;

	invalidateIngredientList: () => void;
	invalidateComponentList: () => void;

	fetchStock: (locationId: number) => Promise<void>;
	fetchForecast: (locationId: number) => Promise<void>;
	fetchAnalytics: (locationId: number) => Promise<void>;
	fetchTransactions: (
		locationId: number,
		filters?: { referenceType?: InventoryReferenceType; referenceId?: number; limit?: number },
	) => Promise<void>;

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

	deleteLocationItem: (params: {
		kind: InventoryReferenceType;
		id: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;

	setupDisplayUnit: (params: UnitTarget & { unitName: string; gramsPerUnit: number }) => Promise<boolean>;
	addUnit: (params: UnitTarget & { unitName: string; gramsPerUnit: number }) => Promise<UnitOption | null>;
	setDefaultUnit: (params: UnitTarget & { unitId: number }) => Promise<boolean>;
	deleteUnit: (params: UnitTarget & { unitId: number }) => Promise<{ ok: boolean; error?: string }>;
	setLowThreshold: (params: {
		locationId: number;
		referenceType: InventoryReferenceType;
		referenceId: number;
		lowThreshold: number | null;
	}) => Promise<{ ok: boolean; error?: string }>;

	addIngredientToLocation: (params: {
		zorgoIngredientId: number;
		ingredientName: string;
		franchiseId: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;
	trackComponentAtLocation: (params: {
		componentId: number;
		componentName: string;
		franchiseId: number;
		locationId: number;
	}) => Promise<{ ok: boolean; error?: string }>;

	loadComponents: () => Promise<void>;
	loadCategories: () => Promise<void>;
	addComponent: (component: Component) => Promise<Component | null>;
	updateComponent: (component: Component) => Promise<Component | null>;
	deleteComponent: (componentId: number) => Promise<boolean>;
}

const useInventoryStore: UseBoundStore<StoreApi<InventoryState>> = create<InventoryState>()(
	devtools(
		immer((set, get) => ({
			stock: [],
			transactions: [],
			forecast: [],
			analytics: null,
			loading: false,
			ingredientListVersion: 0,
			componentListVersion: 0,
			components: [],
			componentTypes: [],
			categories: [],
			itemComponents: [],
			componentsLoaded: false,
			logLevel: 3, // 1 = info, 2 = warnings, 3 = errors

			// Increment a version counter to make ingredient/component list pages refetch.
			invalidateIngredientList: () =>
				set((s) => { s.ingredientListVersion += 1; }, false, "invalidateIngredientList"),
			invalidateComponentList: () =>
				set((s) => { s.componentListVersion += 1; }, false, "invalidateComponentList"),

			fetchStock: async (locationId) => {
				set((s) => { s.loading = true; }, false, "fetchStock/start");
				const stock = await fetchStockRows(locationId);
				set((s) => { s.stock = stock; s.loading = false; }, false, "fetchStock/done");
			},

			fetchForecast: async (locationId) => {
				set((s) => { s.loading = true; }, false, "fetchForecast/start");
				const forecast = await fetchForecastData(locationId);
				set((s) => {
					if (forecast) s.forecast = forecast;
					s.loading = false;
				}, false, "fetchForecast/done");
			},

			fetchAnalytics: async (locationId) => {
				set((s) => { s.loading = true; }, false, "fetchAnalytics/start");
				const analytics = await fetchAnalyticsData(locationId);
				set((s) => {
					if (analytics) s.analytics = analytics;
					s.loading = false;
				}, false, "fetchAnalytics/done");
			},

			fetchTransactions: async (locationId, filters) => {
				set((s) => { s.transactions = []; s.loading = true; }, false, "fetchTransactions/start");
				const transactions = await fetchTransactionRows(locationId, filters);
				set((s) => { s.transactions = transactions; s.loading = false; }, false, "fetchTransactions/done");
			},

			submitTransaction: async (params) => {
				const data = await postInventoryTransaction(params);
				if (data) get().fetchStock(params.locationId);
				return data;
			},

			submitCorrection: async (params) => {
				const data = await postInventoryTransaction({
					...params,
					transactionType: "manual_correction",
				});
				if (data) get().fetchStock(params.locationId);
				return data;
			},

			deleteLocationItem: async ({ kind, id, locationId }) => {
				const result = await deleteLocationItemApi({ kind, id });
				if (!result.ok) return result;
				if (kind === "ingredient") get().invalidateIngredientList();
				else get().invalidateComponentList();
				void get().fetchForecast(locationId);
				return { ok: true };
			},

			setupDisplayUnit: async ({ locationId, ...rest }) => {
				const ok = await setupDisplayUnitApi(rest);
				if (ok) await get().fetchForecast(locationId);
				return ok;
			},

			addUnit: async ({ locationId, ...rest }) => {
				const unit = await addUnitApi(rest);
				if (unit) await get().fetchForecast(locationId);
				return unit;
			},

			setDefaultUnit: async ({ locationId, ...rest }) => {
				const ok = await setDefaultUnitApi(rest);
				if (ok) await get().fetchForecast(locationId);
				return ok;
			},

			deleteUnit: async ({ locationId, ...rest }) => {
				const result = await deleteUnitApi(rest);
				if (result.ok) await get().fetchForecast(locationId);
				return result;
			},

			setLowThreshold: async (params) => {
				const result = await setLowThresholdApi(params);
				if (result.ok) await get().fetchForecast(params.locationId);
				return result;
			},

			addIngredientToLocation: async ({ zorgoIngredientId, ingredientName, franchiseId, locationId }) => {
				const result = await linkIngredientToLocation({ zorgoIngredientId, franchiseId, locationId });
				if (!result.ok || result.locationIngredientId == null) return result;
				await notifyItemAdded("ingredient", {
					locationIngredientId: result.locationIngredientId,
					ingredientName,
					locationId,
					franchiseId,
				});
				get().invalidateIngredientList();
				await get().fetchStock(locationId);
				await get().fetchForecast(locationId);
				return { ok: true };
			},

			trackComponentAtLocation: async ({ componentId, componentName, franchiseId, locationId }) => {
				const result = await trackComponentQuery({ componentId, locationId });
				if (!result.ok || result.locationComponentId == null) return result;
				await notifyItemAdded("component", {
					locationComponentId: result.locationComponentId,
					componentId,
					componentName,
					locationId,
					franchiseId,
				});
				get().invalidateComponentList();
				await get().fetchStock(locationId);
				await get().fetchForecast(locationId);
				return { ok: true };
			},

			loadComponents: async () => {
				const franchiseId = useLocationStore.getState().franchiseId!;
				set((s) => { s.componentsLoaded = false; }, false, "loadComponents/start");
				const { components, componentTypes, itemComponents } =
					await loadFranchiseComponents(franchiseId);
				if (get().logLevel <= 1) {
					console.log(
						"[INVENTORY STORE] loaded",
						components.length,
						"components,",
						componentTypes.length,
						"types,",
						itemComponents.length,
						"item_components",
					);
				}
				set((s) => {
					s.components = components;
					s.componentTypes = componentTypes;
					s.itemComponents = itemComponents;
					s.componentsLoaded = true;
				}, false, "loadComponents/end");
			},

			loadCategories: async () => {
				const franchiseId = useLocationStore.getState().franchiseId!;
				const categories = await fetchFranchiseCategories(franchiseId);
				set((s) => { s.categories = categories; }, false, "loadCategories");
			},

			addComponent: async (component) => {
				const franchiseId = useLocationStore.getState().franchiseId!;
				const created = await insertComponent(franchiseId, component);
				if (created) set((s) => { s.components.push(created); }, false, "addComponent");
				return created;
			},

			deleteComponent: async (componentId) => {
				const franchiseId = useLocationStore.getState().franchiseId!;
				const deleted = await deleteComponentRow(franchiseId, componentId);
				if (deleted) set((s) => { s.components = s.components.filter((c) => c.id !== componentId); }, false, "deleteComponent");
				return deleted;
			},

			updateComponent: async (component) => {
				const franchiseId = useLocationStore.getState().franchiseId!;
				const updated = await updateComponentRow(franchiseId, component);
				if (updated) {
					set((s) => {
						s.components = s.components.map((c) => (c.id === updated.id ? updated : c));
					}, false, "updateComponent");
				}
				return updated;
			},
		})),
		{ name: "InventoryStore" },
	),
);

export default useInventoryStore;
