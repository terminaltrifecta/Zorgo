"use server";
import { NextResponse } from "next/server";
import { fetchSiteToken, SiteTokenError } from "@zorgo/next/server";

export async function GET() {
	try {
		const token = await fetchSiteToken();
		return NextResponse.json({ token });
	} catch (err) {
		// Log the precise reason server-side; keep the client response generic so
		// we don't leak which env/secret detail was wrong.
		console.error("site-token exchange failed:", err);
		const status = err instanceof SiteTokenError && err.reason === "missing-secret" ? 500 : 502;
		return NextResponse.json({ error: "Could not obtain site token" }, { status });
	}
}
