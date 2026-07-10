import { API_BASE_URL } from "../constants";
import { uuid } from "./misc";

let _getToken: (() => Promise<string | null>) | null = null;

export function registerTokenProvider(fn: () => Promise<string | null>) {
	_getToken = fn;
}

export async function getToken(): Promise<string | null> {
	if (!_getToken)
		throw new Error("apiFetch called before registerTokenProvider");
	return _getToken();
}

export async function apiFetch(
	path: string,
	init: RequestInit = {},
): Promise<Response> {
	const token = await getToken();
	const headers = { ...(init.headers as Record<string, string>) };

	if (!headers["x-request-id"]) headers["x-request-id"] = uuid();

	return fetch(`${API_BASE_URL}${path}`, {
		...init,
		headers: {
			"Content-Type": "application/json",
			...(token && { Authorization: `Bearer ${token}` }),
			...headers,
		},
	});
}
