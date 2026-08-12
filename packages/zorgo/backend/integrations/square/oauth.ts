export const SQUARE_VERSION = "2026-05-20";
// PAYMENTS_WRITE is needed to record the external payment that marks a mirrored
// order paid. Adding it changes the OAuth consent, so already-connected sellers
// must re-authorize once.
const SCOPES = ["ORDERS_WRITE", "ORDERS_READ", "PAYMENTS_WRITE", "MERCHANT_PROFILE_READ"];

export const SQUARE_HOST =
	process.env.SQUARE_ENV === "production"
		? "https://connect.squareup.com"
		: "https://connect.squareupsandbox.com";
const SQUARE_APP_ID = process.env.SQUARE_APP_ID!;
const SQUARE_APP_SECRET = process.env.SQUARE_APP_SECRET!;

interface SquareTokens {
	accessToken: string;
	refreshToken: string;
	expiresAt: string;
	merchantId: string;
}

// The redirect URI is the one registered in the Square console, so it isn't
// passed here — Square uses the app's configured value.
export function buildAuthorizeUrl(state: string): string {
	const params = new URLSearchParams({
		client_id: SQUARE_APP_ID,
		scope: SCOPES.join(" "),
		session: "false",
		state,
	});
	return `${SQUARE_HOST}/oauth2/authorize?${params}`;
}

async function obtainToken(body: Record<string, string>): Promise<SquareTokens> {
	const res = await fetch(`${SQUARE_HOST}/oauth2/token`, {
		method: "POST",
		headers: { "Content-Type": "application/json", "Square-Version": SQUARE_VERSION },
		body: JSON.stringify({ client_id: SQUARE_APP_ID, client_secret: SQUARE_APP_SECRET, ...body }),
	});
	const json = await res.json();
	if (!res.ok) throw new Error(`Square token exchange failed: ${JSON.stringify(json.errors ?? json)}`);
	return {
		accessToken: json.access_token,
		refreshToken: json.refresh_token,
		expiresAt: json.expires_at,
		merchantId: json.merchant_id,
	};
}

export function exchangeCode(code: string): Promise<SquareTokens> {
	return obtainToken({ code, grant_type: "authorization_code" });
}

export function refreshAccessToken(refreshToken: string): Promise<SquareTokens> {
	return obtainToken({ refresh_token: refreshToken, grant_type: "refresh_token" });
}

export async function listLocations(accessToken: string): Promise<{ id: string; name: string }[]> {
	const res = await fetch(`${SQUARE_HOST}/v2/locations`, {
		headers: { Authorization: `Bearer ${accessToken}`, "Square-Version": SQUARE_VERSION },
	});
	const json = await res.json();
	if (!res.ok) throw new Error(`Square listLocations failed: ${JSON.stringify(json.errors ?? json)}`);
	return (json.locations ?? []).map((l: { id: string; name: string }) => ({ id: l.id, name: l.name }));
}
