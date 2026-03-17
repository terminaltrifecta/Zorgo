import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "../utils/supabase";
import { AuthStore } from "./AuthStore";
import { OnboardingRequest } from "../schemas";

interface OnboardingState {
	currentStep: number;
	isLoading: boolean;
	error: string | null;
	request: OnboardingRequest | null;

	initialize: () => Promise<void>;
	submitRequest: (data: {
		franchise_name: string;
		number_of_locations: number;
		phone: string;
		email: string;
	}) => Promise<void>;
	setCurrentStep: (step: number) => void;
	completeOnboarding: () => Promise<void>;
}

const OnboardingStore = create<OnboardingState>()(
	devtools(
		(set, get) => ({
			currentStep: 0,
			isLoading: false,
			error: null,
			request: null,

			initialize: async () => {
				const userId = AuthStore.getState().user?.id;
				if (!userId) return;

				set({ isLoading: true, error: null });
				try {
					const { data, error } = await supabase
						.from("requests")
						.select("*")
						.eq("user_id", userId)
						.maybeSingle();

					if (error) throw new Error(error.message);
					set({ request: data as OnboardingRequest | null, isLoading: false });
				} catch (err: any) {
					console.error("[OnboardingStore] initialize error:", err);
					set({ error: err.message, isLoading: false });
				}
			},

			submitRequest: async (data) => {
				const userId = AuthStore.getState().user?.id;
				if (!userId) {
					set({ error: "Not authenticated" });
					return;
				}

				set({ isLoading: true, error: null });
				try {
					const { data: row, error } = await supabase
						.from("requests")
						.insert({
							user_id: userId,
							franchise_name: data.franchise_name,
							number_of_locations: data.number_of_locations,
							phone: data.phone,
							email: data.email,
							status: "requested_access",
						})
						.select()
						.single();

					if (error) throw new Error(error.message);

					set({ request: row as OnboardingRequest, isLoading: false });
					AuthStore.getState().setFranchiseStatus("requested_access");
				} catch (err: any) {
					console.error("[OnboardingStore] submitRequest error:", err);
					set({ error: err.message, isLoading: false });
				}
			},

			setCurrentStep: (step: number) => set({ currentStep: step }),

			completeOnboarding: async () => {
				const request = get().request;
				if (!request) {
					set({ error: "No request found" });
					return;
				}

				set({ isLoading: true, error: null });
				try {
					const { error } = await supabase
						.from("requests")
						.update({ status: "pending_approval" })
						.eq("id", request.id);

					if (error) throw new Error(error.message);

					set({
						request: { ...request, status: "pending_approval" },
						isLoading: false,
					});
					AuthStore.getState().setFranchiseStatus("pending_approval");
				} catch (err: any) {
					console.error("[OnboardingStore] completeOnboarding error:", err);
					set({ error: err.message, isLoading: false });
				}
			},
		}),
		{ name: "OnboardingStore" }
	)
);

export { OnboardingStore };
export default OnboardingStore;
