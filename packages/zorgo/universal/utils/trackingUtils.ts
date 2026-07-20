import {
    CartStore,
    LocationStore,
    LogStore,
    MenuStore,
    PaymentStore,
    PromotionStore,
    RecommendationStore,
    WebsiteCoreStore,
    useCartTotals,
} from "../store";

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../constants";


export function getOrCreateSessionId(): string {
    const make = () => `ses_${crypto.randomUUID()}`;
    if (typeof sessionStorage === "undefined") return make();
    const key = "zorgo_session_id";
    let id = sessionStorage.getItem(key);
    if (!id) {
        id = make();
        sessionStorage.setItem(key, id);
    }
    return id;
}

export function parseUtmParams(search: string | null) {
    if (!search) return undefined;
    const params = new URLSearchParams(search);
    const source = params.get("utm_source") || undefined;
    const medium = params.get("utm_medium") || undefined;
    const campaign = params.get("utm_campaign") || undefined;
    if (!source && !medium && !campaign) return undefined;
    return { source, medium, campaign };
}

/**
 * Final queue flush using fetch with keepalive: true so it survives page
 * close. Constructs the Supabase REST URL manually.
 */
export function flushWithKeepalive() {
    const { trackingQueue } = LogStore.getState();
    if (trackingQueue.length === 0) return;

    const batch = [...trackingQueue];
    LogStore.setState({ trackingQueue: [] });

    try {
        // unload path stays on raw fetch because we need keepalive: true
        fetch(`${SUPABASE_URL}/rest/v1/interactions`, {
            method: "POST",
            keepalive: true,
            headers: {
                "Content-Type": "application/json",
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify(batch),
        });
    } catch {
        LogStore.setState((state) => ({
            trackingQueue: [...batch, ...state.trackingQueue],
        }));
    }
}
