import { createClient, processLock } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../constants";

// Detect environment: React Native, Browser, or Node.js
const isReactNative =
	(globalThis as any)?.navigator?.product === "ReactNative";
	
const isNode = typeof process !== "undefined" && process.versions?.node;

const getStorage = () => {
	// Don't use AsyncStorage in Node.js/server environments
	if (isNode) return undefined;
	
	// Only use AsyncStorage in React Native
	if (isReactNative) {
		try {
			return require("@react-native-async-storage/async-storage").default;
		} catch {
			return undefined;
		}
	}
	
	// Browser - Supabase will use localStorage by default
	return undefined;
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	auth: {
		autoRefreshToken: true,
		persistSession: true,
		detectSessionInUrl: !isReactNative,
		...(getStorage() ? { storage: getStorage() } : {}),
		lock: processLock,
	},
});

export function setDeviceAuth(deviceId: number | string | null) {
	if (!supabase?.rest?.headers) {
		return;
	}

	if (deviceId) {
		supabase.rest.headers["x-zorgo-device-id"] = String(deviceId);
	} else {
		delete supabase.rest.headers["x-zorgo-device-id"];
	}
}
