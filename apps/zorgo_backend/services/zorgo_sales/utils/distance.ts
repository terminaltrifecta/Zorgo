import { HQ_ADDRESS } from "@zorgo/universal/constants";

const DISTANCE_MATRIX = "https://maps.googleapis.com/maps/api/distancematrix/json";
const KEY = process.env.GOOGLE_PLACES_API_KEY;

/**
 * Drive time in seconds from HQ to each destination (null where not routable).
 * One origin (HQ) × destinations in a single request.
 * ponytail: Distance Matrix caps at 25 destinations/request; batch callers must chunk.
 */
export async function getDriveSecondsFromHQ(
	destinations: { lat: number; lng: number }[],
): Promise<(number | null)[]> {
	if (destinations.length === 0) return [];

	const params = new URLSearchParams({
		origins: HQ_ADDRESS,
		destinations: destinations.map((d) => `${d.lat},${d.lng}`).join("|"),
		departure_time: "now", // enables duration_in_traffic
		key: KEY!,
	});

	const res = await fetch(`${DISTANCE_MATRIX}?${params}`);
	const data = await res.json();
	const elements = data.rows?.[0]?.elements ?? [];

	return destinations.map((_, i) => {
		const el = elements[i];
		if (el?.status !== "OK") return null;
		return el.duration_in_traffic?.value ?? el.duration?.value ?? null;
	});
}
