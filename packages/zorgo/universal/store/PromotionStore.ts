import { create } from "zustand";
import { Promotion } from "../interfaces";
import { supabase } from "../utils/supabase";

// dependencies
import { AuthStore } from "./AuthStore";
import { immer } from "zustand/middleware/immer";

export interface PromotionState {
	// keep in mind all of the "add" functions are only adding to the local state
	promotions: Promotion[];

	getPromotions: (
		status: string
	) => Promise<Promotion[]>;

	addPromotion: (promotion: Promotion) => Promise<void>;
	updatePromotion: (promotion: Promotion) => Promise<void>;
	deletePromotion: (promotionId: number) => Promise<void>;
}

const PromotionStore = create<PromotionState>()(
	immer((set, get) => ({
		promotions: [],
		getPromotions: async (
			status: string
		): Promise<Promotion[]> => {
			if (get().promotions.length > 0) {
				if (status === "active") {
					return get().promotions.filter((p) => p.is_active);
				} else if (status === "inactive") {
					return get().promotions.filter((p) => !p.is_active);
				} else if (status === "past") {
					return get().promotions.filter(
						(p) => p.end_date && p.end_date < new Date().toISOString()
					);
				}
			}

			const franchiseId = AuthStore.getState().franchiseId;
			if (!franchiseId) {
				console.log("No franchise ID found");
				return [];
			}

			const { data, error } = await supabase
				.from("promotions")
				.select("*")
				.eq("franchise_id", franchiseId);

			if (error) throw error;
			if (!data) console.log("No promotions found for franchise");

			set({ promotions: data as Promotion[] });

			return get().getPromotions(status);
		},

		addPromotion: async (promotion: Promotion) => {
			const { data, error } = await supabase
				.from("promotions")
				.insert(promotion)
				.select("*")
				.single();

			if (error) throw error;
			if (!data) console.log("No promotion added");

			set({ promotions: [...get().promotions, data as Promotion] });
		},

		updatePromotion: async (promotion: Promotion) => {
			const { data, error } = await supabase
				.from("promotions")
				.update(promotion)
				.eq("id", promotion.id)
				.select("*")
				.single();

			if (error) throw error;
			if (!data) console.log("No promotion updated");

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

			set({ promotions: get().promotions.filter((p) => p.id !== promotionId) });
		},
	}))
);

export default PromotionStore;
