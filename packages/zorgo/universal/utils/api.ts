import { API_BASE_URL } from "../constants";

let _getToken: (() => Promise<string | null>) | null = null;

export function registerTokenProvider(fn: () => Promise<string | null>) {
	_getToken = fn;
}

export async function getToken(): Promise<string | null> {
	if (!_getToken) throw new Error("apiFetch called before registerTokenProvider");
	return _getToken();
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
	const token = await getToken();
	return fetch(`${API_BASE_URL}${path}`, {
		...init,
		headers: {
			"Content-Type": "application/json",
			...(token && { Authorization: `Bearer ${token}` }),
			...(init.headers as Record<string, string>),
		},
	});
}
