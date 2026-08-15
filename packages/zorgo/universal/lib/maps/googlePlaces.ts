import { apiFetch } from "../../utils/api";
import type { Coordinates } from "../../utils/orderUtils";

export interface PlaceSuggestion {
	placeId: string;
	description: string;
}

export type ResolvedPlace = Coordinates & { address: string };

/**
 * Backend-proxied Places autocomplete. Works anywhere `apiFetch` works, including
 * React Native — unlike `loadGoogleMapsScript` below, which is browser-only.
 */
export async function fetchPlaceSuggestions(
	input: string,
	sessionToken: string,
	bias?: (Coordinates & { radiusMiles: number }) | null,
): Promise<PlaceSuggestion[]> {
	const res = await apiFetch("/places/autocomplete", {
		method: "POST",
		body: JSON.stringify({ input, sessionToken, bias }),
	});
	if (!res.ok) return [];
	const body = (await res.json()) as { data?: PlaceSuggestion[] };
	return body.data ?? [];
}

export async function fetchPlaceDetails(
	placeId: string,
	sessionToken: string,
): Promise<ResolvedPlace | null> {
	const res = await apiFetch("/places/details", {
		method: "POST",
		body: JSON.stringify({ placeId, sessionToken }),
	});
	if (!res.ok) return null;
	const body = (await res.json()) as { data?: ResolvedPlace };
	return body.data ?? null;
}

/** Loads Maps JavaScript API with Places library once per page. */
export function loadGoogleMapsScript(apiKey: string): Promise<void> {
	if (typeof window === "undefined") {
		return Promise.reject(new Error("Google Maps can only load in the browser"));
	}
	const w = window as Window & { google?: { maps?: { places?: unknown } } };
	if (w.google?.maps?.places) {
		return Promise.resolve();
	}
	return new Promise((resolve, reject) => {
		const existing = document.querySelector(
			'script[src^="https://maps.googleapis.com/maps/api/js"]',
		);
		if (existing) {
			existing.addEventListener("load", () => resolve(), { once: true });
			existing.addEventListener("error", () => reject(new Error("Maps script failed")), {
				once: true,
			});
			return;
		}
		const script = document.createElement("script");
		script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
		script.async = true;
		script.defer = true;
		script.onload = () => resolve();
		script.onerror = () => reject(new Error("Failed to load Google Maps"));
		document.head.appendChild(script);
	});
}
