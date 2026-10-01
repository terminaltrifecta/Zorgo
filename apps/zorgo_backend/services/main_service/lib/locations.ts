import { latLngToCell } from "h3-js";
import { H3_RESOLUTION, authorize } from "@zorgo/universal";
import type { Access, Franchise, Location } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const LOCATION_TTL = 60 * 60 * 24; // 24 hours

/**
 * The franchise a location belongs to — the lookup that turns a location-scoped
 * request into something the per-franchise role map can answer. Cached: a
 * location does not change hands. Null means the location does not exist, which
 * every caller must read as "no access" rather than "unknown".
 */
export function franchiseOfLocation(locationId: number): Promise<number | null> {
	return cached(`location:franchise:${locationId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", locationId)
			.maybeSingle();
		if (error) throw error;
		return data?.franchise_id ?? null;
	});
}

/**
 * `authorize` for a caller who named a location and nothing else — the one place
 * the franchise lookup is worth doing on the way. A franchise-scoped token
 * reaches every location under it without listing them, so a miss on
 * `locationIds` falls back to the location's franchise; a caller holding neither
 * cannot be helped by the lookup, so it is skipped.
 */
export async function authorizeLocation(
	auth: Access | undefined,
	locationId: number,
): Promise<boolean> {
	if (authorize(auth, { locationId })) return true;
	if (!auth?.franchiseIds?.length) return false;

	return authorize(auth, { franchiseId: await franchiseOfLocation(locationId) });
}

export function fetchFranchise(franchiseId: number): Promise<Franchise> {
	return cached(`franchise:${franchiseId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("franchises")
			.select("*")
			.eq("franchise_id", franchiseId)
			.single();
		if (error) throw error;
		return data;
	});
}

export function fetchLocation(locationId: number): Promise<{
	stripe_account_id: string | null;
	lat: number | null;
	lng: number | null;
}> {
	return cached(`location:${locationId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("stripe_account_id, lat, lng")
			.eq("location_id", locationId)
			.single();
		if (error) throw error;
		return data;
	});
}

/**
 * The location row as it is right now. Deliberately uncached: staff flip
 * force_close / delivery_paused mid-service and the next order has to see it.
 */
export async function fetchLiveLocation(locationId: number): Promise<Location | null> {
	const { data, error } = await supabase
		.from("locations")
		.select("*")
		.eq("location_id", locationId)
		.maybeSingle();
	if (error) throw error;
	return data as Location | null;
}

// No locations.block_id column — resolved via latLngToCell here instead.
export function fetchAllLocationBlocks() {
	return cached("locations:blocks", LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("location_id, name, address, lat, lng, franchise_id, franchises(name)")
			.not("lat", "is", null)
			.not("lng", "is", null);
		if (error) throw error;
		return (data ?? []).map((loc) => ({ ...loc, block_id: latLngToCell(loc.lat as number, loc.lng as number, H3_RESOLUTION) }));
	});
}
// Everything a public site may show about a location: where it is, when it is
// open, and the coordinates for the JSON-LD. Deliberately not `select("*")` —
// the row also carries Stripe ids and the owning user_id.
const PUBLIC_LOCATION_COLUMNS = [
	"location_id",
	"franchise_id",
	"name",
	"address",
	"phone",
	"lat",
	"lng",
	"force_close",
	"status",
	...["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].flatMap(
		(day) => [`${day}_open`, `${day}_close`],
	),
].join(", ");

/**
 * The franchise's publicly-listable locations, for the site prebuild: address,
 * coordinates, and the weekly hours that drive OpenStatus and the JSON-LD.
 * Inactive locations are dropped; a null status predates the column and counts
 * as active.
 */
export function fetchPublicLocations(franchiseId: number): Promise<Location[]> {
	return cached(`franchise:locations:public:${franchiseId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select(PUBLIC_LOCATION_COLUMNS)
			.eq("franchise_id", franchiseId)
			.or("status.is.null,status.eq.active")
			.order("location_id");
		if (error) throw error;
		return (data ?? []) as unknown as Location[];
	});
}
