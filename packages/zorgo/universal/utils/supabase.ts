import { createClient, processLock } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../constants";

const isReactNative =
	(globalThis as any)?.navigator?.product === "ReactNative" ||
	typeof (globalThis as any)?.document === "undefined";

const getStorage = () => {
	if (!isReactNative) return undefined;
	try {
		return require("@react-native-async-storage/async-storage").default;
	} catch {
		return undefined;
	}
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
