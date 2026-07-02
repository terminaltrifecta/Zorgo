import { createClient, processLock } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../constants";
import { deviceFetch } from "./deviceToken";

declare global {
	/** Webpack leaves this `require` out of the bundle graph (avoids pulling `react-native`). */
	var __non_webpack_require__:
		| ((id: string) => { supabase: SupabaseClient })
		| undefined;
}

const isReactNative =
	(globalThis as any)?.navigator?.product === "ReactNative";

const isNode = typeof process !== "undefined" && process.versions?.node;
const isBrowser =
	!isReactNative && !isNode && typeof (globalThis as any)?.document !== "undefined";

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
	if (isBrowser) {
		return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
			global: { fetch: deviceFetch },
		});
	}

	return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
		auth: {
			autoRefreshToken: true,
			persistSession: true,
			detectSessionInUrl: !isReactNative,
			...(getStorage() ? { storage: getStorage() } : {}),
			lock: processLock,
		},
		global: { fetch: deviceFetch },
	});
}

export const supabase = createSupabaseClient();
