/**
 * Thin proxy over the Google Places API (New) so clients never hold the API key.
 * Exists because the POS is React Native and cannot use the browser Places widget
 * that `website-core/DeliveryAddressField` relies on.
 *
 * Session tokens matter: an autocomplete session that ends in a details lookup is
 * billed as one unit, whereas tokenless autocomplete bills per keystroke. Clients
 * must generate a UUID per address-entry session and pass the same one to both
 * endpoints. See docs at developers.google.com/maps/documentation/places/web-service.
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const PLACES_API = "https://places.googleapis.com/v1";
// Google wants meters; the rest of the delivery domain speaks miles.
const METERS_PER_MILE = 1609.34;

const AutocompleteSchema = z.object({
	input: z.string().min(1).max(200),
	sessionToken: z.string().min(1).max(100),
	/** Biases results toward the ordering location so nearby addresses rank first. */
	bias: z
		.object({ lat: z.number(), lng: z.number(), radiusMiles: z.number().positive() })
		.nullish(),
});

const DetailsSchema = z.object({
	placeId: z.string().min(1).max(300),
	sessionToken: z.string().min(1).max(100),
});

app.post("/autocomplete", zValidator("json", AutocompleteSchema), async (c) => {
	const { input, sessionToken, bias } = c.req.valid("json");
	const apiKey = process.env.GOOGLE_PLACES_API_KEY;
	if (!apiKey) return c.json({ error: "GOOGLE_PLACES_API_KEY is not set" }, 500);

	const res = await fetch(`${PLACES_API}/places:autocomplete`, {
		method: "POST",
		headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey },
		body: JSON.stringify({
			input,
			sessionToken,
			includedRegionCodes: ["us"],
			...(bias && {
				locationBias: {
					circle: {
						center: { latitude: bias.lat, longitude: bias.lng },
						radius: bias.radiusMiles * METERS_PER_MILE,
					},
				},
			}),
		}),
	});

	if (!res.ok) {
		// Google's body carries the real reason (key restrictions, API not enabled,
		// billing) — a bare status is not diagnosable.
		log.error(
			{ status: res.status, body: await res.text() },
			"Places autocomplete failed",
		);
		return c.json({ error: "Places autocomplete failed" }, 502);
	}

	const body = (await res.json()) as {
		suggestions?: {
			placePrediction?: {
				placeId?: string;
				text?: { text?: string };
			};
		}[];
	};

	const suggestions = (body.suggestions ?? [])
		.map((s) => s.placePrediction)
		.filter((p): p is { placeId: string; text?: { text?: string } } => !!p?.placeId)
		.map((p) => ({ placeId: p.placeId, description: p.text?.text ?? "" }));

	return c.json({ data: suggestions });
});

app.post("/details", zValidator("json", DetailsSchema), async (c) => {
	const { placeId, sessionToken } = c.req.valid("json");
	const apiKey = process.env.GOOGLE_PLACES_API_KEY;
	if (!apiKey) return c.json({ error: "GOOGLE_PLACES_API_KEY is not set" }, 500);

	const url = new URL(`${PLACES_API}/places/${encodeURIComponent(placeId)}`);
	url.searchParams.set("sessionToken", sessionToken);

	const res = await fetch(url, {
		headers: {
			"X-Goog-Api-Key": apiKey,
			"X-Goog-FieldMask": "formattedAddress,location",
		},
	});

	if (!res.ok) {
		log.error(
			{ status: res.status, body: await res.text() },
			"Places details failed",
		);
		return c.json({ error: "Places details failed" }, 502);
	}

	const body = (await res.json()) as {
		formattedAddress?: string;
		location?: { latitude?: number; longitude?: number };
	};

	const lat = body.location?.latitude;
	const lng = body.location?.longitude;
	if (!body.formattedAddress || lat == null || lng == null) {
		return c.json({ error: "Place has no resolvable address" }, 502);
	}

	return c.json({ data: { address: body.formattedAddress, lat, lng } });
});

export default app;
