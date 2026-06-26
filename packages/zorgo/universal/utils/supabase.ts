import { createClient, processLock } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../constants";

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

// Device JWT set by DeviceStore after verifyDevice(). Injected directly into
// PostgREST + Realtime — bypasses GoTrue, which rejects non-GoTrue-issued JWTs.
let _deviceToken: string | null = null;
export function setDeviceToken(token: string | null) { _deviceToken = token; }

const deviceFetch: typeof fetch = (url, init) => {
	if (!_deviceToken) return fetch(url, init);
	const headers = new Headers(init?.headers);
	headers.set("Authorization", `Bearer ${_deviceToken}`);
	return fetch(url, { ...init, headers });
};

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
