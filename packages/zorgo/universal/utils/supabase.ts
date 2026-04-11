import { createClient, processLock } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../constants";

const isReactNative =
	(globalThis as any)?.navigator?.product === "ReactNative";

const isNode = typeof process !== "undefined" && process.versions?.node;
const isBrowser = !isReactNative && !isNode && typeof document !== "undefined";

function getStorage() {
	if (isNode) return undefined;

	if (isReactNative) {
		try {
			return require("@react-native-async-storage/async-storage").default;
		} catch {
			return undefined;
		}
	}

	return undefined;
}

function createSupabaseClient() {
	if (isReactNative) {
		// POS/native runtime must share a single Supabase auth client instance so
		// refresh token rotation cannot race across two persisted clients.
		return require("../../native/utils/supabase").supabase;
	}

	if (isBrowser) {
		const { createBrowserClient } = require("@supabase/ssr");
		return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
	}

	return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
		auth: {
			autoRefreshToken: true,
			persistSession: true,
			detectSessionInUrl: !isReactNative,
			...(getStorage() ? { storage: getStorage() } : {}),
			lock: processLock,
		},
	});
}

export const supabase = createSupabaseClient();
