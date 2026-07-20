const PLACES_API = "https://maps.googleapis.com/maps/api/place";
const NEARBY_SEARCH_URL = `${PLACES_API}/nearbysearch/json`;

export interface PlaceDetails {
	name: string;
	formatted_address?: string;
	formatted_phone_number?: string;
	website?: string;
	rating?: number;
	user_ratings_total?: number;
	reviews?: { text?: string; rating?: number }[];
	types?: string[];
	price_level?: number;
	geometry?: { location: { lat: number; lng: number } };
}

export async function getPlaceDetails(placeId: string): Promise<PlaceDetails> {
	const params = new URLSearchParams({
		place_id: placeId,
		fields: "name,formatted_address,formatted_phone_number,website,rating,user_ratings_total,reviews,types,price_level,geometry/location",
		key: process.env.GOOGLE_PLACES_API_KEY!,
	});
	const res = await fetch(`${PLACES_API}/details/json?${params}`);
	const data = await res.json();
	if (!data.result) {
		throw new Error(`Google Places failed (${data.status ?? "no status"})${data.error_message ? `: ${data.error_message}` : ""}`);
	}
	return data.result as PlaceDetails;
}

export interface NearbySearchResult {
	place_id: string;
	name: string;
	geometry: { location: { lat: number; lng: number } };
	types?: string[];
	business_status?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY";
	user_ratings_total?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchNearbyRestaurants(lat: number, lng: number, radiusMeters: number): Promise<NearbySearchResult[]> {
	const results: NearbySearchResult[] = [];
	let pageToken: string | undefined;

	for (let page = 0; page < 3; page++) {
		const params = new URLSearchParams({
			location: `${lat},${lng}`,
			radius: String(Math.round(radiusMeters)),
			type: "restaurant",
			key: process.env.GOOGLE_PLACES_API_KEY!,
			...(pageToken ? { pagetoken: pageToken } : {}),
		});
		const res = await fetch(`${NEARBY_SEARCH_URL}?${params}`);
		const data = await res.json();

		if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
			throw new Error(`Nearby Search failed (${data.status})${data.error_message ? `: ${data.error_message}` : ""}`);
		}

		results.push(...(data.results ?? []));
		if (!data.next_page_token) break;
		pageToken = data.next_page_token;
		await sleep(2000);
	}

	return results;
}
