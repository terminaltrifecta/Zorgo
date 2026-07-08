// Zero-import module — intentionally has no imports so it can never land in a
// require cycle. DeviceStore writes here; supabase clients read here via deviceFetch.
let _token: string | null = null;
export const getDeviceToken = () => _token;
export const setDeviceToken = (t: string | null) => { _token = t; };

export const deviceFetch: typeof fetch = (url, init) => {
	if (!_token) return fetch(url, init);
	const headers = new Headers(init?.headers);
	headers.set("Authorization", `Bearer ${_token}`);
	return fetch(url, { ...init, headers });
};
