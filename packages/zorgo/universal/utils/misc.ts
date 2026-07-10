/**
 * Platform-safe RFC-4122 v4 UUID — the single sanctioned id generator across @zorgo.
 * Uses native crypto.randomUUID when present (web/node/webview — secure, fast);
 * otherwise a self-contained Math.random v4 so React Native / Hermes works with no
 * polyfill or native module. Output is always valid v4 (passes backend z.uuid()).
 * ponytail: the Math.random branch is unique but NOT a CSPRNG. Fine for request/session
 * ids; generateDeviceSecret rides on it too (matches prior RN behavior). If device
 * secrets ever need real entropy, add react-native-get-random-values + uuid there only.
 */
export const uuid = (): string => {
	if (typeof globalThis.crypto?.randomUUID === "function")
		return globalThis.crypto.randomUUID();
	return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
	});
};

/** Format phone for Stripe billing details: +1 for US 10-digit, + prefix for 11-digit */
export function formatPhoneForStripe(phone: string): string {
	const p = (phone || "").replace(/\D/g, "");
	if (p.length === 11) return `+${p}`;
	return `+1${p}`;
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
	'#ef4444', // red
	'#3b82f6', // blue
	'#22c55e', // green
	'#eab308', // yellow
	'#a855f7', // purple
	'#ec4899', // pink
	'#6366f1', // indigo
	'#14b8a6', // teal
	'#f97316', // orange
	'#06b6d4', // cyan
	'#84cc16', // lime
	'#f43f5e', // rose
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

/** snake/underscore key → Title Case label. order_listener → "Order Listener". */
export function titleCase(str: string): string {
	return str.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
