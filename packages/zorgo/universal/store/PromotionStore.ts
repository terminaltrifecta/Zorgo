import { create } from "zustand";
import { Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";
import {
	type TargetGroup,
	type MessageBlast,
	type SentMessageLog,
	SentMessageLogSchema,
} from "../messagingSchemas";

// dependencies
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { isAfter, isBefore } from "date-fns";
import { useLocationStore as LocationStore } from "./LocationStore";
import z from "zod";

export interface PromotionState {
	// keep in mind all of the "add" functions are only adding to the local state
	promotions: Promotion[];
	/** Consumer-facing: active promos for website/kiosk display */
	activePromotions: Promotion[];
	logLevel: number;

	// personal marketer
	personalMarketerEnabled: boolean;
	personalMarketerGroup: TargetGroup | null;

	// messaging metrics
	recentBlasts: MessageBlast[];
	recentMessageLogs: SentMessageLog[];

	getPromotions: (status: string) => Promise<Promotion[]>;

	/** Fetch active promotions for franchise/location (website/kiosk). Sets activePromotions. */
	getActivePromotions: (franchiseId: number, locationId?: number) => Promise<Promotion[]>;
	/** Fetch a single promotion by code. */
	getPromotionByCode: (code: string, franchiseId: number) => Promise<Promotion | null>;

	addPromotion: (promotion: Promotion) => Promise<void>;
	updatePromotion: (promotion: Promotion) => Promise<void>;
	deletePromotion: (promotionId: number) => Promise<void>;

	// personal marketer actions
	getPersonalMarketerSettings: () => Promise<void>;
	setPersonalMarketerEnabled: (enabled: boolean) => Promise<void>;
	setPersonalMarketerGroup: (group: TargetGroup) => Promise<void>;

	// messaging metrics actions
	getRecentBlasts: (limit?: number) => Promise<MessageBlast[]>;
	getRecentMessageLogs: (limit?: number) => Promise<SentMessageLog[]>;
}

const PromotionStore = create<PromotionState>()(
	devtools(
		immer((set, get) => ({
			logLevel: 1, // 1 for information, 2 for warnings, 3 for errors
			promotions: [],
			activePromotions: [],

			// personal marketer state
			personalMarketerEnabled: false,
			personalMarketerGroup: null as TargetGroup | null,

			// messaging metrics state
			recentBlasts: [] as MessageBlast[],
			recentMessageLogs: [] as SentMessageLog[],

			// returns the promotions filtered by status. does not fetch or update the store promotions
			getPromotions: async (status: string): Promise<Promotion[]> => {
				get().logLevel <= 1 &&
					console.log("getPromotions called with status:", status);
				const normalizedStatus = status.toLowerCase();

				function filterByStatus(promos: Promotion[]) {
					if (normalizedStatus === "all") {
						return promos;
					} else if (normalizedStatus === "past") {
						return promos.filter(
							(p) => p.end_date && isBefore(new Date(p.end_date!), new Date()),
						);
					} else if (normalizedStatus === "active") {
						return promos.filter(
							(p) =>
								p.is_active && // not forced off
								(!p.start_date ||
									isBefore(new Date(p.start_date!), new Date())) && // has started
								(!p.end_date || isAfter(new Date(p.end_date!), new Date())), // has not ended
						);
					} else if (normalizedStatus === "inactive") {
						return promos.filter(
							(p) =>
								!p.is_active || // forced off
								isAfter(new Date(p.start_date!), new Date()), // hasn't started yet
						);
					}

					return promos;
				}

				// If we already have promotions locally, just filter and return.
				if (get().promotions.length > 0) {
					return filterByStatus(get().promotions);
				}

				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 && console.warn("No franchise ID found");
					return [];
				}

				const { data, error } = await supabase
					.from("promotions")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) throw error;
				if (!data)
					get().logLevel <= 2 &&
						console.warn("No promotions found for franchise");

				set({ promotions: data as Promotion[] }, false, "getPromotions");

				// Avoid recursion: filter the freshly fetched data directly.
				get().logLevel <= 1 &&
					console.log("filtering promotions by status", data);
				return filterByStatus(data as Promotion[]);
			},

			getActivePromotions: async (
				franchiseId: number,
				locationId?: number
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
					"getActivePromotions"
				);
				return filtered as Promotion[];
			},

			getPromotionByCode: async (
				code: string,
				franchiseId: number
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
					.select("personal_marketer, personal_marketer_group")
					.eq("franchise_id", franchiseId)
					.single();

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
						personalMarketerEnabled: data?.personal_marketer ?? false,
						personalMarketerGroup:
							(data?.personal_marketer_group as TargetGroup) ?? null,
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

			setPersonalMarketerGroup: async (group: TargetGroup) => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return;
				}

				const { error } = await supabase
					.from("franchise_marketing")
					.upsert(
						{ franchise_id: franchiseId, personal_marketer_group: group },
						{ onConflict: "franchise_id" },
					);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error setting marketer group:",
							error.message,
						);
					throw error;
				}

				set(
					{ personalMarketerGroup: group },
					false,
					"setPersonalMarketerGroup",
				);
			},

			// ----------------------------------------------------------------
			// Messaging Metrics
			// ----------------------------------------------------------------

			getRecentBlasts: async (limit: number = 10): Promise<MessageBlast[]> => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return [];
				}

				const { data, error } = await supabase
					.from("message_blasts")
					.select("*")
					.eq("franchise_id", franchiseId)
					.order("created_at", { ascending: false })
					.limit(limit);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error fetching blasts:",
							error.message,
						);
					throw error;
				}

				const blasts = (data ?? []) as MessageBlast[];
				set({ recentBlasts: blasts }, false, "getRecentBlasts");
				return blasts;
			},

			getRecentMessageLogs: async (
				limit: number = 20,
			): Promise<SentMessageLog[]> => {
				const franchiseId = LocationStore.getState().franchiseId;
				if (!franchiseId) {
					get().logLevel <= 2 &&
						console.warn("[PROMOTION STORE] No franchise ID found");
					return [];
				}

				const { data, error } = await supabase
					.from("sent_messages_log")
					.select("*")
					.eq("franchise_id", franchiseId)
					.order("sent_at", { ascending: false })
					.limit(limit);

				get().logLevel > 1 &&
					console.log(
						"[PROMOTION STORE] message logs:",
						JSON.stringify(data, null, 2),
					);

				if (error) {
					get().logLevel <= 3 &&
						console.error(
							"[PROMOTION STORE] Error fetching message logs:",
							error.message,
						);
					throw error;
				}

				const logs = SentMessageLogSchema.array().parse(data);
				
				console.log(
					"[PROMOTION STORE] message logs:",
					JSON.stringify(logs, null, 2),
				);

				set({ recentMessageLogs: logs }, false, "getRecentMessageLogs");
				return logs;
			},
		})),
		{ name: "PromotionStore" },
	),
);

export default PromotionStore;
