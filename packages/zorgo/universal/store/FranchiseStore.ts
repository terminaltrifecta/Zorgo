import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "../utils/supabase";
import type { Franchise } from "../interfaces";
import LogStore from "./LogStore";

interface FranchiseState {
	franchise: Franchise | null;
	loading: boolean;
	error: Error | null;

	// Actions
	fetchFranchise: (franchiseId: number) => Promise<void>;
	updateFranchise: (franchise: Partial<Franchise>) => Promise<void>;
	reset: () => void;
}

const FranchiseStore = create<FranchiseState>()(
	devtools(
		(set, get) => ({
			franchise: null,
			loading: false,
			error: null,

			fetchFranchise: async (franchiseId: number) => {
				set({ loading: true, error: null });

				const { data, error } = await supabase
					.from("franchises")
					.select("*")
					.eq("franchise_id", franchiseId)
					.single();

			if (error) {
				console.error("Error fetching franchise:", error.message, error.code, error.details);
				LogStore.getState().error("[Franchise] Fetch failed: " + error.message);
				LogStore.getState().reportError(new Error(error.message || "Failed to fetch franchise"));
				set({ error: new Error(error.message || "Failed to fetch franchise"), loading: false });
				return;
			}

			LogStore.getState().info("[Franchise] Loaded: " + (data as Franchise).name);
			set({
				franchise: data as Franchise,
				loading: false,
			});
			},

			updateFranchise: async (updates: Partial<Franchise>) => {
				const { franchise } = get();
				if (!franchise) {
					set({ error: new Error("No franchise loaded") });
					return;
				}

				set({ loading: true, error: null });

				// Only send fields that exist in the database
				const dbUpdates: Record<string, any> = {};
				if (updates.name !== undefined) dbUpdates.name = updates.name;

				const { data, error } = await supabase
					.from("franchises")
					.update(dbUpdates)
					.eq("franchise_id", franchise.franchise_id)
					.select()
					.single();

			if (error) {
				console.error("Error updating franchise:", error.message, error.code, error.details);
				LogStore.getState().error("[Franchise] Update failed: " + error.message);
				LogStore.getState().reportError(new Error(error.message || "Failed to update franchise"));
				set({ error: new Error(error.message || "Failed to update franchise"), loading: false });
				return;
			}

				set({
					franchise: { ...franchise, ...data } as Franchise,
					loading: false,
				});
			},

			reset: () => {
				set({
					franchise: null,
					loading: false,
					error: null,
				});
			},
		}),
		{ name: "FranchiseStore" }
	)
);

export { FranchiseStore };
export default FranchiseStore;

