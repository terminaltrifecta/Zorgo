"use server";
import { NextResponse } from "next/server";
import { fetchSiteToken } from "../../../lib/zorgoSiteToken";

export async function GET() {
	const token = await fetchSiteToken();
	if (!token) {
		return NextResponse.json({ error: "Missing or invalid ZORGO_SITE_SECRET env var" }, { status: 500 });
	}
	return NextResponse.json({ token });
}
