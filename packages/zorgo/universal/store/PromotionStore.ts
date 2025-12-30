import { create } from "zustand";
import { Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";

// dependencies
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { isAfter, isBefore } from "date-fns";
import { useLocationStore as LocationStore } from "./LocationStore";

export interface PromotionState {
	// keep in mind all of the "add" functions are only adding to the local state
	promotions: Promotion[];
	logLevel: number;

	getPromotions: (status: string) => Promise<Promotion[]>;

	addPromotion: (promotion: Promotion) => Promise<void>;
	updatePromotion: (promotion: Promotion) => Promise<void>;
	deletePromotion: (promotionId: number) => Promise<void>;
}

const PromotionStore = create<PromotionState>()(
	devtools(
		immer((set, get) => ({
			logLevel: 1, // 1 for information, 2 for warnings, 3 for errors
			promotions: [],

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
							(p) => p.end_date && isBefore(new Date(p.end_date!), new Date())
						);
					} else if (normalizedStatus === "active") {
						return promos.filter(
							(p) =>
								p.is_active && // not forced off
								(!p.start_date ||
									isBefore(new Date(p.start_date!), new Date())) && // has started
								(!p.end_date || isAfter(new Date(p.end_date!), new Date())) // has not ended
						);
					} else if (normalizedStatus === "inactive") {
						return promos.filter(
							(p) =>
								!p.is_active || // forced off
								isAfter(new Date(p.start_date!), new Date()) // hasn't started yet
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
						JSON.stringify(promotion, null, 2)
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
					console.log("[PROMOTION STORE] promotion updated:", JSON.stringify(data, null, 2));
				}

				set({
					promotions: get().promotions.map((p) =>
						p.id === promotion.id ? promotion : p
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
		})),
		{ name: "PromotionStore" }
	)
);

export default PromotionStore;
