import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "../utils/supabase";
import type { FranchiseBranding } from "../interfaces";

interface FranchiseDesignState {
	designs: Map<number, FranchiseBranding>;
	loading: boolean;
	error: Error | null;
	fetchDesignForFranchise: (franchiseId: number) => Promise<FranchiseBranding | undefined>;
	createDesign: (franchiseId: number, design: Partial<FranchiseBranding>) => Promise<FranchiseBranding>;
	updateDesign: (franchiseId: number, updates: Partial<FranchiseBranding>) => Promise<FranchiseBranding>;
	getDesign: (franchiseId: number) => FranchiseBranding | undefined;
}

const HEX_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
const validateColors = (updates: Partial<FranchiseBranding>) => {
	for (const [key, value] of Object.entries(updates)) {
		if (key.includes("color") && value && typeof value === "string" && !HEX_REGEX.test(value)) {
			throw new Error(`Invalid hex color for ${key}: ${value}`);
		}
	}
};

const FranchiseDesignStore = create<FranchiseDesignState>()(
	devtools(
		(set, get) => ({
			designs: new Map(),
			loading: false,
			error: null,

			fetchDesignForFranchise: async (franchiseId: number) => {
				set({ loading: true, error: null });
				try {
					const { data, error } = await supabase.from("franchise_branding").select("*").eq("franchise_id", franchiseId).single();
					if (error) {
						if (error.code === "PGRST116") return undefined;
						throw error;
					}
					const design = data as FranchiseBranding;
					const designs = new Map(get().designs);
					designs.set(franchiseId, design);
					set({ designs, loading: false });
					return design;
				} catch (error) {
					console.error("Error fetching franchise design:", error);
					set({ error: error as Error, loading: false });
					return undefined;
				}
			},

			createDesign: async (franchiseId: number, designData: Partial<FranchiseBranding>) => {
				set({ loading: true, error: null });
				const colors = {
					primary_color: designData.primary_color || "#6636BF",
					accent_color: designData.accent_color || "#9943E9",
					background_color: designData.background_color || "#FFFFFF",
					text_color: designData.text_color || "#1F2937",
				};
				validateColors(colors);
				try {
					const { data, error } = await supabase.from("franchise_branding").insert({ franchise_id: franchiseId, ...colors }).select().single();
					if (error) {
						console.error("Error creating franchise design:", error.message, error.code, error.details);
						throw new Error(error.message || "Failed to create franchise design");
					}
					const design = data as FranchiseBranding;
					const designs = new Map(get().designs);
					designs.set(franchiseId, design);
					await supabase.from("franchises").update({ design_id: design.design_id }).eq("franchise_id", franchiseId);
					set({ designs, loading: false });
					return design;
				} catch (error) {
					console.error("Error creating franchise design:", error);
					set({ error: error as Error, loading: false });
					throw error;
				}
			},

			updateDesign: async (franchiseId: number, updates: Partial<FranchiseBranding>) => {
				set({ loading: true, error: null });
				try {
					validateColors(updates);
					let design = get().designs.get(franchiseId);
					if (!design) {
						design = await get().fetchDesignForFranchise(franchiseId);
						if (!design) return await get().createDesign(franchiseId, updates);
					}
					const { data, error } = await supabase.from("franchise_branding").update({ ...updates, updated_at: new Date().toISOString() }).eq("design_id", design.design_id).select().single();
					if (error) {
						console.error("Error updating franchise design:", error.message, error.code, error.details);
						throw new Error(error.message || "Failed to update franchise design");
					}
					const updatedDesign = data as FranchiseBranding;
					const designs = new Map(get().designs);
					designs.set(franchiseId, updatedDesign);
					set({ designs, loading: false });
					return updatedDesign;
				} catch (error) {
					console.error("Error updating franchise design:", error);
					set({ error: error as Error, loading: false });
					throw error;
				}
			},

			getDesign: (franchiseId: number) => get().designs.get(franchiseId) || undefined,
		}),
		{ name: "FranchiseDesignStore" }
	)
);

export { FranchiseDesignStore };
export default FranchiseDesignStore;

