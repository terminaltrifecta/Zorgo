import { API_BASE_URL } from "../constants";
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

/**
 * Authenticated fetch wrapper for the Zorgo API.
 * Injects the Supabase JWT as a Bearer token. Content-Type and body are
 * the caller's responsibility — this wrapper only handles auth.
 */
export async function apiFetch(
	path: string,
	init: RequestInit = {},
): Promise<Response> {
	const headers = await getAuthHeaders();
	return fetch(`${API_BASE_URL}${path}`, {
		...init,
		headers: { ...headers, ...(init.headers as Record<string, string>) },
	});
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

/**
 * Retries an async function up to `attempts` times with exponential backoff.
 * Delays: 500ms, 1000ms, 2000ms (default baseDelayMs=500, attempts=3).
 */
export async function withRetry<T>(
	fn: () => Promise<T>,
	attempts = 3,
	baseDelayMs = 500,
): Promise<T> {
	for (let i = 0; i < attempts; i++) {
		try {
			return await fn();
		} catch (err) {
			if (i === attempts - 1) throw err;
			await new Promise<void>((r) => setTimeout(r, baseDelayMs * 2 ** i));
		}
	}
	throw new Error("unreachable");
}

export function csvFormat(array: any[]): string {
	return `(${array.join(",")})`;
}

/** Maps a 1–100 importance value to a color: 1 = red, 100 = green */
export function valueToColor(value: number): string {
	return `hsl(${value * 1.2}deg, 75%, 55%)`;
}
const _RANDOM_COLOR_PALETTE = [
	"#0097a7",
	"#c0392b",
	"#2e7d32",
	"#d35400",
	"#7b1fa2",
	"#1565c0",
] as const;

/**
 * Deterministically picks a display color from a fixed palette based on any input string.
 * Same string always maps to the same color. Useful for avatar backgrounds.
 */
export function getRandomColor(str: string): string {
	let h = 0;

	for (let i = 0; i < str.length; i++) {
		h = (h * 31 + str.charCodeAt(i)) | 0;
	}

	// Use bitwise absolute value to handle negative hash results smoothly
	const index = Math.abs(h) % _RANDOM_COLOR_PALETTE.length;

	return _RANDOM_COLOR_PALETTE[index] as string;
}
