import { create } from "zustand";
import { Promotion, Platforms, MessageResult } from "../interfaces";
import { supabase } from "../utils/supabase";
import {
	type PersonalMarketerRun,
	type OutboundMessage,
	OutboundMessageSchema,
} from "../messagingSchemas";
import { API_BASE_URL } from "../constants";
import { getAuthHeaders } from "../utils/misc";

// dependencies
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { useLocationStore as LocationStore } from "./LocationStore";
import { filterBySchedule } from "../utils/menuUtils";
import {
	getPromotions,
	getActivePromotions,
	getPromotionByCode,
	addPromotion,
	updatePromotion,
	deletePromotion,
	fetchMarketerSettings,
	setPersonalMarketerEnabled,
	getRecentRuns,
} from "./PromoUtils/marketerCalls";

export interface PromotionState {
	// keep in mind all of the "add" functions are only adding to the local state
	promotions: Promotion[];
	/** ALL is_active=true promos from DB — unfiltered by schedule. Source of truth for the ticker. */
	allPromotions: Promotion[];
	/** Schedule-filtered active promos for the current time window. Used by CartStore and UI. */
	activePromotions: Promotion[];
	logLevel: number;

	// personal marketer
	personalMarketerEnabled: boolean;

	// messaging metrics
	recentRuns: PersonalMarketerRun[];

	/** Gets all promotions for the franchise */
	getPromotions: (franchiseId: number) => Promise<Promotion[]>;

	/** Fetch active promotions for franchise/location (website/kiosk/pos). Sets activePromotions. */
	getActivePromotions: (
		franchiseId: number,
		locationId?: number,
		platform?: Platforms,
	) => Promise<Promotion[]>;
	/** Fetch a single promotion by code. */
	getPromotionByCode: (
		code: string,
		franchiseId: number,
	) => Promise<Promotion | null>;

	addPromotion: (promotion: Promotion) => Promise<void>;
	updatePromotion: (promotion: Promotion) => Promise<void>;
	deletePromotion: (promotionId: number) => Promise<void>;

	// personal marketer actions
	getPersonalMarketerSettings: () => Promise<void>;
	setPersonalMarketerEnabled: (enabled: boolean) => Promise<void>;

	// messaging metrics actions
	getRecentRuns: (limit?: number) => Promise<PersonalMarketerRun[]>;

	createBlastRun: (
		franchiseId: number,
		promotionId: number,
	) => Promise<PersonalMarketerRun>;
}

const PromotionStore = create<PromotionState>()(
	devtools(
		immer((set, get) => ({
			logLevel: 1, // 1 for information, 2 for warnings, 3 for errors
			promotions: [],
			allPromotions: [],
			activePromotions: [],

			// personal marketer state
			personalMarketerEnabled: false,

			// messaging metrics state
			recentRuns: [] as PersonalMarketerRun[],
			recentOutboundMessages: [] as MessageResult[],

			getPromotions: async (franchiseId: number): Promise<Promotion[]> => {
				const data = await getPromotions(franchiseId);
				set({ promotions: data }, false, "getPromotions");
				return data;
			},

			getActivePromotions: async (
				franchiseId: number,
				locationId?: number,
				platform: Platforms = Platforms.Website,
			): Promise<Promotion[]> => {
				const { active, all } = await getActivePromotions(
					franchiseId,
					platform,
					locationId,
				);

				set(
					{ allPromotions: all, activePromotions: active },
					false,
					"getActivePromotions",
				);
				return active;
			},

			getPromotionByCode: async (
				code: string,
				franchiseId: number,
			): Promise<Promotion | null> => {
				return await getPromotionByCode(code, franchiseId);
			},

			addPromotion: async (promotion: Promotion) => {
				const added = await addPromotion(promotion);

				set((state) => {
					state.promotions.push(added);
				});
			},

			updatePromotion: async (promotion: Promotion) => {
				const updated = await updatePromotion(promotion);

				set((state) => {
					state.promotions = state.promotions.map((p) =>
						p.id === updated.id ? updated : p,
					);
				});
			},

			deletePromotion: async (promotionId: number) => {
				await deletePromotion(promotionId);
				set((state) => {
					state.promotions = state.promotions.filter(
						(p) => p.id !== promotionId,
					);
				});
			},

			// ----------------------------------------------------------------
			// Personal Marketer
			// ----------------------------------------------------------------

			getPersonalMarketerSettings: async () => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return;
				}

				const enabled = await fetchMarketerSettings(franchiseId);
				set(
					{ personalMarketerEnabled: enabled },
					false,
					"getPersonalMarketerSettings",
				);
			},

			setPersonalMarketerEnabled: async (enabled: boolean) => {
				const franchiseId = LocationStore.getState().franchiseId;

				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return;
				}

				await setPersonalMarketerEnabled(franchiseId, enabled);

				set(
					{ personalMarketerEnabled: enabled },
					false,
					"setPersonalMarketerEnabled",
				);
			},

			// ----------------------------------------------------------------
			// Messaging Metrics
			// ----------------------------------------------------------------

			getRecentRuns: async (
				limit: number = 10,
			): Promise<PersonalMarketerRun[]> => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return [];
				}

				const runs = await getRecentRuns(franchiseId, limit);
				set({ recentRuns: runs }, false, "getRecentRuns");
				return runs as PersonalMarketerRun[];
			},

			createBlastRun: async (
				franchiseId: number,
				promotionId: number,
			): Promise<PersonalMarketerRun> => {
				const headers = await getAuthHeaders();
				const response = await fetch(`${API_BASE_URL}/marketing/create-run`, {
					method: "POST",
					headers: { ...headers, "Content-Type": "application/json" },
					body: JSON.stringify({
						franchiseId,
						source: "blast",
						strategyId: "promotionalBlast",
						promotionId,
						dryRun: false,
					}),
				});

				if (!response.ok) {
					const err = await response.json().catch(() => ({}));
					throw new Error(err?.error ?? `HTTP ${response.status}`);
				}

				const { run } = await response.json();
				await get().getRecentRuns();
				return run as PersonalMarketerRun;
			},
		})),
		{ name: "PromotionStore" },
	),
);

export default PromotionStore;
