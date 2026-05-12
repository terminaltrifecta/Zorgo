import DeviceInfo from "react-native-device-info";
import { API_BASE_URL } from "@shared";
import { supabase } from "native/utils";
import { hashAndroidId } from "@zorgo/universal/utils/hashAndroidId";
// backend will have this too

export async function fetchToken() {
    // step 1. fetch from backend
    console.log("about to fetch from backend")

    // get android id and prove you're an outsider with a
    // shared token

    const androidId = await getAndroidId();
    const hash = hashAndroidId(androidId);


    const response = await fetch(`${API_BASE_URL}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            androidId: androidId,
            hash: hash
        })
    })

    if (!response.ok) {
        throw new Error("Failed to fetch token");
    }

    const { token } = await response.json();
    console.log("token the backend shit out", token)

    await supabase.auth.setSession({
        access_token: token,
        refresh_token: "" // no need since 10 year expiry
    })



}

export async function getAndroidId() {
    console.log("about to get android id")
    const androidId = await DeviceInfo.getAndroidId();
    if (!androidId || androidId === "unknown") {
        throw new Error("Unable to retrieve Android ID");
    }
    return androidId;
}