import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../../universal/constants";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	auth: {
		...(Platform.OS !== "web" ? { storage: AsyncStorage } : {}),
		autoRefreshToken: true,
		persistSession: true,
		detectSessionInUrl: false,
		lock: processLock,
	},
});

if (Platform.OS !== "web") {
	AppState.addEventListener("change", async (state) => {
		supabase.auth.startAutoRefresh();
		await supabase.auth.getSession();


	});
}

export const setDeviceAuth = (deviceId: number | null) => {
	if (deviceId) {
		supabase.rest.headers["x-zorgo-device-id"] = deviceId.toString();
	} else {
		delete supabase.rest.headers["x-zorgo-device-id"];
	}
};
