import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../../universal/constants";
import { deviceFetch } from "../../universal/utils/deviceToken";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	auth: {
		storage: AsyncStorage,
		autoRefreshToken: false,
		persistSession: true,
		detectSessionInUrl: false,
	},
	global: { fetch: deviceFetch },
});
