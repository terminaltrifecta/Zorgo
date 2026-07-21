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
