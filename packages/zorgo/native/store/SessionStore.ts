import { create } from "zustand";
import { Subscription, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";


import { DeviceRecord, Employee } from "../../universal/interfaces";
import { fetchToken } from "./SessionUtils/fetchToken";



function generateSessionId(): string {
	const hex = () => Math.random().toString(16).slice(2);
	return `ses_${hex()}${hex()}`;
}

interface SessionState {
	user: User | null;
	sessionId: string;
	logLevel: number;
	authBootstrapStatus: "idle" | "loading" | "ready" | "error";
	start: (device?: DeviceRecord) => Promise<void>;


	timeInitialized: Date;

	getTimeInitialized: () => Date;


	getAuthHeaders: () => Promise<Record<string, string>>;

}

export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => ({
			user: null,
			activeEmployee: null,
			employees: [],
			employeeFranchiseId: null,
			sessionId: generateSessionId(),
			timeInitialized: new Date(),
			logLevel: 2, // 1 for information, 2 for warnings, 3 for errors
			authBootstrapStatus: "idle",
			manualSignOutInFlight: false,
			authSubscription: null,
			// init
			start: async (passedDevice?: DeviceRecord) => {
				set({ authBootstrapStatus: "loading" });
				console.log("[sessionstore] starting auth bootstrap")

				// check if we have session
				try {
					console.log("[sessionstore] checking for existing session")
					const { data: { session } } = await supabase.auth.getSession();

					// we have past session
					console.log("[sessionstore] found existing session", session)
					if (session?.access_token) {
						set({ user: session.user, authBootstrapStatus: "ready" });
						return;
					}

					console.log("[sessionstore] no existing session, fetching new one")
					// we do not have session, need to fetch
					await fetchToken(); // <-- fetches and sets new session

					const { data: { session: newSession } } = await supabase.auth.getSession();
					if (!newSession) throw new Error("Failed to fetch token");

					set({ user: newSession.user, authBootstrapStatus: "ready" });


				} catch (error) {
					set({ authBootstrapStatus: "error" });
					console.error("Failed to get session", error);
					return;
				}




			},

			getAuthHeaders: async (): Promise<Record<string, string>> => {
				const { data: { session } } = await supabase.auth.getSession();
				const token = session?.access_token;
				if (!token) {
					throw new Error("No token found");
				}
				return {
					"Content-Type": "application/json",
					"Authorization": `Bearer ${token}`,
				};
			},

			// getter
			getTimeInitialized: () => get().timeInitialized,

		}),
		{
			name: "session-2",
			version: 3,
			migrate: (persistedState: any) => {
				const s =
					persistedState && typeof persistedState === "object"
						? { ...persistedState }
						: {};
				delete s.REDIRECT_URL;
				return s;
			},
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				user: state.user,
				timeInitialized: state.timeInitialized,
				logLevel: state.logLevel,
			}),
		}
	)
);

export const useGetUser = () => useSessionStore((state) => state.user);
export const useGetTimeInitialized = () =>
	useSessionStore((state) => state.getTimeInitialized);
export default useSessionStore;
