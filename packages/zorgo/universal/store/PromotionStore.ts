import { create } from "zustand";
import { Promotion, Platforms } from "../interfaces";
import { supabase } from "../utils/supabase";
import {
	type PersonalMarketerRun,
	type OutboundMessage,
	OutboundMessageSchema,
} from "../messagingSchemas";

// dependencies
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { isAfter, isBefore } from "date-fns";
import { useLocationStore as LocationStore } from "./LocationStore";
import z from "zod";
import { filterPromotionByStatus } from "@shared/utils/priceUtils";

export interface PromotionState {
	// keep in mind all of the "add" functions are only adding to the local state
	promotions: Promotion[];
	/** Consumer-facing: active promos for website/kiosk display */
	activePromotions: Promotion[];
	logLevel: number;

	// personal marketer
	personalMarketerEnabled: boolean;

	// messaging metrics
	recentRuns: PersonalMarketerRun[];
	recentOutboundMessages: OutboundMessage[];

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
	getRecentOutboundMessages: (limit?: number) => Promise<OutboundMessage[]>;
}

const PromotionStore = create<PromotionState>()(
	devtools(
		immer((set, get) => ({
			logLevel: 1, // 1 for information, 2 for warnings, 3 for errors
			promotions: [],
			activePromotions: [],

			// personal marketer state
			personalMarketerEnabled: false,

			// messaging metrics state
			recentRuns: [] as PersonalMarketerRun[],
			recentOutboundMessages: [] as OutboundMessage[],

			getPromotions: async (franchiseId: number): Promise<Promotion[]> => {
				const { data, error } = await supabase
					.from("promotions")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) {
					throw error;
				}

				set({ promotions: data as Promotion[] }, false, "getPromotions");
				return data as Promotion[];
			},

			getActivePromotions: async (
				franchiseId: number,
				locationId?: number,
				platform: Platforms = Platforms.Website,
			): Promise<Promotion[]> => {
				const { data, error } = await supabase
					.from("promotions")
					.select("*")
					.eq("is_active", true)
					.eq("franchise_id", franchiseId);

				if (error) {
					console.error("Error fetching promotions:", error);
					set({ activePromotions: [] }, false, "getActivePromotions");
					return [];
				}

				const nowDate = new Date();
				const filtered = (data || []).filter((promo: Promotion) => {
					if (promo.start_date) {
						const startDate = new Date(promo.start_date);
						if (startDate > nowDate) return false;
					}
					if (promo.end_date) {
						const endDate = new Date(promo.end_date);
						if (endDate < nowDate) return false;
					}

					// Platform Filter
					if (promo.platforms && promo.platforms.length > 0) {
						if (!promo.platforms.includes(platform)) return false;
					}

					if (!promo.is_automatic) return false;
					if (promo.location_id != null && locationId !== undefined) {
						if (promo.location_id !== locationId) return false;
					} else if (promo.location_id != null && locationId === undefined) {
						return false;
					}
					return true;
				});

				set(
					{ activePromotions: filtered as Promotion[] },
					false,
					"getActivePromotions",
				);
				return filtered as Promotion[];
			},

			getPromotionByCode: async (
				code: string,
				franchiseId: number,
			): Promise<Promotion | null> => {
				const { data, error } = await supabase
					.from("promotions")
					.select("*")
					.eq("promo_code", code)
					.eq("franchise_id", franchiseId)
					.eq("is_active", true)
					.single();

				if (error || !data) return null;
				return data as Promotion;
			},

			addPromotion: async (promotion: Promotion) => {
				const { data, error } = await supabase
					.from("promotions")
					.insert(promotion)
					.select("*")
					.single();

				if (error) throw error;
				if (!data) get().logLevel <= 2 && console.warn("No promotion added");

				set((state) => {
					state.promotions.push(data as Promotion);
				});
			},

			updatePromotion: async (promotion: Promotion) => {
				get().logLevel <= 1 &&
					console.log(
						"updatePromotion called with:",
						JSON.stringify(promotion, null, 2),
					);

				const { data, error } = await supabase
					.from("promotions")
					.update(promotion)
					.eq("id", promotion.id)
					.select("*")
					.single();

				if (error) {
					get().logLevel <= 3 &&
						console.error("Error updating promotion:", error.message);
					throw error;
				}

				if (!data) get().logLevel <= 2 && console.warn("No promotion updated");

				if (get().logLevel <= 1) {
					console.log(
						"[PROMOTION STORE] promotion updated:",
						JSON.stringify(data, null, 2),
					);
				}

				set({
					promotions: get().promotions.map((p) =>
						p.id === promotion.id ? promotion : p,
					),
				});
			},

			deletePromotion: async (promotionId: number) => {
				const { data, error } = await supabase
					.from("promotions")
					.delete()
					.eq("id", promotionId)
					.select("*")
					.single();

				if (error) throw error;
				if (!data) console.log("No promotion deleted");

				set({
					promotions: get().promotions.filter((p) => p.id !== promotionId),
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

				const { data, error } = await supabase
					.from("franchise_marketing")
					.select("personal_marketer")
					.eq("franchise_id", franchiseId)
					.maybeSingle();

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error fetching marketer settings:",
							error.message,
						);
					return;
				}

				set(
					{
						personalMarketerEnabled: data?.personal_marketer || false,
					},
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

				const { error } = await supabase
					.from("franchise_marketing")
					.upsert(
						{ franchise_id: franchiseId, personal_marketer: enabled },
						{ onConflict: "franchise_id" },
					);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error toggling personal marketer:",
							error.message,
						);
					throw error;
				}

				// Keep agent_skill_config in sync so the agent worker runs for this franchise
				supabase
					.from("agent_skill_config")
					.upsert(
						{
							franchise_id: franchiseId,
							skill_id: "personal-marketer",
							enabled,
							updated_at: new Date().toISOString(),
						},
						{ onConflict: "franchise_id,skill_id" },
					)
					.then(({ error: syncErr }) => {
						if (syncErr) {
							console.error(
								"[PROMOTION STORE] Failed to sync agent_skill_config:",
								syncErr.message,
							);
						}
					});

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

				const { data, error } = await supabase
					.from("personal_marketer_runs")
					.select("*")
					.eq("franchise_id", franchiseId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error fetching marketer runs:",
							error.message,
						);
					throw error;
				}

				const runs = (data ?? []) as PersonalMarketerRun[];
				set({ recentRuns: runs }, false, "getRecentRuns");
				return runs;
			},

			getRecentOutboundMessages: async (
				limit: number = 20,
			): Promise<OutboundMessage[]> => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return [];
				}

				const { data, error } = await supabase
					.from("outbound_messages")
					.select("*")
					.eq("franchise_id", franchiseId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error fetching outbound messages:",
							error.message,
						);
					throw error;
				}

				const parsed = OutboundMessageSchema.array().safeParse(data ?? []);
				const messages = parsed.success
					? parsed.data
					: ((data ?? []) as OutboundMessage[]);

				set(
					{ recentOutboundMessages: messages },
					false,
					"getRecentOutboundMessages",
				);
				return messages;
			},
		})),
		{ name: "PromotionStore" },
	),
);

export default PromotionStore;
