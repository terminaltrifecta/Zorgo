import { apiFetch } from "../../utils/api";
import type { Coordinates } from "../../utils/orderUtils";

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

export interface PlaceSuggestion {
	placeId: string;
	description: string;
}

/**
 * Address suggestions through main_service's /places proxy, for clients that
 * can't run the browser widget (the POS). Resolves to [] on any failure so
 * address entry degrades to typing it out instead of breaking.
 */
export async function fetchPlaceSuggestions(
	input: string,
	sessionToken: string,
	bias?: (Coordinates & { radiusMiles: number }) | null,
): Promise<PlaceSuggestion[]> {
	try {
		const res = await apiFetch("/places/autocomplete", {
			method: "POST",
			body: JSON.stringify({ input, sessionToken, bias: bias ?? null }),
		});
		if (!res.ok) return [];
		const { data } = (await res.json()) as { data?: PlaceSuggestion[] };
		return data ?? [];
	} catch {
		return [];
	}
}

/** The chosen suggestion's address and coordinates, or null if it can't be resolved. */
export async function fetchPlaceDetails(
	placeId: string,
	sessionToken: string,
): Promise<({ address: string } & Coordinates) | null> {
	try {
		const res = await apiFetch("/places/details", {
			method: "POST",
			body: JSON.stringify({ placeId, sessionToken }),
		});
		if (!res.ok) return null;
		const { data } = (await res.json()) as { data?: { address: string } & Coordinates };
		return data ?? null;
	} catch {
		return null;
	}
}
