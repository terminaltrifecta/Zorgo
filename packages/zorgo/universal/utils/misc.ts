import { supabase } from "./supabase";

/** Format phone for Stripe billing details: +1 for US 10-digit, + prefix for 11-digit */
export function formatPhoneForStripe(phone: string): string {
	const p = (phone || "").replace(/\D/g, "");
	if (p.length === 11) return `+${p}`;
	return `+1${p}`;
}

/** Get auth headers with JWT token for API calls */
export async function getAuthHeaders(): Promise<Record<string, string>> {
	const { data } = await supabase.auth.getSession();
	return {
		"Content-Type": "application/json",
		...(data.session && {
			Authorization: `Bearer ${data.session.access_token}`,
		}),
	};
}

export function getStorage() {
	// Check if we're in a browser environment (web)
	// Using globalThis avoids needing DOM types in tsconfig
	const global = globalThis as any;
	if (
		typeof global.window !== "undefined" &&
		typeof global.window.localStorage !== "undefined"
	) {
		// Web - use localStorage (zustand's default)
		return global.window.localStorage;
	}

	// Check if we're in React Native
	const isReactNative =
		global?.navigator?.product === "ReactNative" ||
		(typeof global?.document === "undefined" && typeof process === "undefined");

	if (isReactNative) {
		try {
			// React Native - use AsyncStorage
			return require("@react-native-async-storage/async-storage").default;
		} catch {
			// AsyncStorage not available, return undefined (no persistence)
			return undefined;
		}
	}

	// Node.js/server environment - no persistence
	return undefined;
}

export function csvFormat(array: any[]): string {
	return `(${array.join(",")})`;
}

/** Maps a 1–100 importance value to a color: 1 = red, 100 = green */
export function valueToColor(value: number): string {
	return `hsl(${value * 1.2}deg, 75%, 55%)`;
}