// set at scaffold time in .env (NEXT_PUBLIC_API_BASE_URL); localhost fallback
// keeps a stray dev run from silently hitting production.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";

export async function fetchSiteToken(): Promise<string | undefined> {
	const secret = process.env.ZORGO_SITE_SECRET;
	if (!secret) return undefined;
	try {
		const res = await fetch(`${API_BASE_URL}/auth/site-token`, {
			method: "POST",
			headers: { "x-zorgo-site-secret": secret },
			next: { revalidate: 3600 },
		});
		if (!res.ok) return undefined;
		const { token } = await res.json();
		return token as string;
	} catch {
		return undefined;
	}
}
