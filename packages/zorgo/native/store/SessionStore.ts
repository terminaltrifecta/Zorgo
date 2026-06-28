import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceStore } from "../../universal/store";

function generateSessionId(): string {
	const hex = () => Math.random().toString(16).slice(2);
	return `ses_${hex()}${hex()}`;
}

interface SessionState {
	sessionId: string;
	timeInitialized: Date;
	status: "loading" | "ready" | "activation_required" | "error";
	start: () => Promise<void>;
	resetSession: () => void;
	getTimeInitialized: () => Date;
}

export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => ({
			sessionId: generateSessionId(),
			timeInitialized: new Date(),
			status: "loading" as const,

			start: async () => {
				set({ status: "loading" });
				set({ status: DeviceStore.getState().status === "authenticated" ? "ready" : "activation_required" });
			},

			resetSession: () => set({ sessionId: generateSessionId() }),

			getTimeInitialized: () => get().timeInitialized,
		}),
		{
			name: "session-2",
			version: 2,
			migrate: (persistedState: any) => {
				const s = persistedState && typeof persistedState === "object" ? { ...persistedState } : {};
				delete s.REDIRECT_URL;
				return s;
			},
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				timeInitialized: state.timeInitialized,
			}),
		},
	),
);

export const useGetTimeInitialized = () => useSessionStore((state) => state.getTimeInitialized);
export default useSessionStore;
