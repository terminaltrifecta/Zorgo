import { SupabaseClient } from "@supabase/supabase-js";
import { formatInTimeZone, toDate } from "date-fns-tz";
import { supabase as defaultSupabase } from "./supabase";
import { Franchise, Location } from "../interfaces";
import { LOCATION_ORDERING_TIMEZONE } from "./locationOrderingAvailability";

const DAYS = [
	"sunday",
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
] as const;


export async function getFranchiseForLocation(
	locationId: number,
	supabaseOverride?: SupabaseClient,
): Promise<Franchise> {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: location, error } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.single();

	if (error || !location) {
		throw new Error("Failed to fetch location");
	}

	const { data: franchise, error: franchiseError } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", location.franchise_id)
		.single();

	if (franchiseError || !franchise) {
		throw new Error("Failed to fetch franchise");
	}

	return franchise;
}

export async function getLocationsForFranchise(
	franchiseId: number,
	supabaseOverride?: SupabaseClient,
): Promise<number[]> {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: locations, error: locationsError } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (locationsError) {
		throw new Error("Failed to fetch locations");
	}

	return locations?.map((l) => l.location_id) ?? [];
}

export async function getSiblingLocations(
	locationId: number,
	supabaseOverride?: SupabaseClient,
): Promise<number[]> {
	const supabase = supabaseOverride || defaultSupabase;

	const franchise = await getFranchiseForLocation(locationId, supabase);

	const locations = await getLocationsForFranchise(
		franchise.franchise_id,
		supabase,
	);

	return locations;
}

// for ztech and devices
export async function getLocationDataByUserId(userId: string, supabaseOverride?: SupabaseClient) {

	const supabase = supabaseOverride || defaultSupabase;

	// 1. get all data from permissions table by user id

	const { data: permissionData, error: permissionError } = await supabase
		.from("permissions")
		.select("franchise_id, location_id")
		.eq("user_id", userId);

	if (permissionError) throw permissionError;

	// step 2. return all franchises and locations in set

	const allFranchiseIds = new Set(permissionData?.map((p) => p.franchise_id).filter((id): id is number => id != null) ?? []);

	const franchiseIdsWithFullAccess = new Set(permissionData
		?.filter((p) => p.location_id === null && p.franchise_id !== null)
		.map((p) => p.franchise_id));

	const locationIds = permissionData?.map((p) => p.location_id).filter((id): id is number => id != null) ?? [];

	const { data: franchiseData, error: franchiseError } = await supabase
		.from("franchises")
		.select("*")
		.in("franchise_id", Array.from(allFranchiseIds));

	if (franchiseError) throw franchiseError;

	// gets all locations with full access or the specific locations the user has access to
	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("*")
		.or(`location_id.in.(${locationIds.join(",")}), franchise_id.in.(${Array.from(franchiseIdsWithFullAccess).join(",")})`);

	if (locationError) throw locationError;

	return {
		franchises: franchiseData,
		locations: locationData,
	};

}


// for websites using site token (franchise_id decoded from JWT)
export async function getLocationDataByFranchiseId(franchiseId: number, supabaseOverride?: SupabaseClient) {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: franchiseData, error: franchiseError } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", franchiseId);

	if (franchiseError) throw franchiseError;

	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("*")
		.eq("franchise_id", franchiseId);

	if (locationError) throw locationError;

	return { franchises: franchiseData, locations: locationData };
}

// for websites (legacy API key path — kept for backward compat until all sites migrate to site tokens)
export async function getLocationDataByApiKey(apiKey: string, supabaseOverride?: SupabaseClient) {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: apiKeyData, error: apiKeyError } = await supabase
		.from("api_keys")
		.select("franchise_id")
		.eq("key_value", apiKey)
		.single();

	if (apiKeyError) throw apiKeyError;

	const { data: franchiseData, error: franchiseError } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", apiKeyData.franchise_id);

	if (franchiseError) throw franchiseError;

	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("*")
		.eq("franchise_id", apiKeyData.franchise_id);

	if (locationError) throw locationError;

	return {
		franchises: franchiseData,
		locations: locationData,
	};
}

export async function updateLocation(
	updates: Partial<Location>,
	location: Location,
	supabaseOverride?: SupabaseClient,
) {
	const supabase = supabaseOverride || defaultSupabase;

	const updated = {
		...location,
		...updates,
	} as Location;

	const { data, error } = await supabase
		.from("locations")
		.update(updated)
		.eq("location_id", location.location_id)
		.select()
		.single();

	if (error) throw error;
	return data;

}


export async function setForceClose(
	locationId: number,
	forceClose: boolean,
	supabaseOverride?: SupabaseClient,
) {
	const supabase = supabaseOverride || defaultSupabase;
	const { data, error } = await supabase
		.from("locations")
		.update({ force_close: forceClose })
		.eq("location_id", locationId);

	if (error) throw error;
	return data;
}

export async function createLocation(
	locationData: Partial<Location>,
	supabaseOverride?: SupabaseClient,

) {
	const supabase = supabaseOverride || defaultSupabase;

	const { data, error } = await supabase
		.from("locations")
		.insert(locationData)
		.select()
		.single();

	if (error) throw error;
	return data as Location;
}

export async function deleteLocation(
	locationId: number,
	supabaseOverride?: SupabaseClient
) {
	const supabase = supabaseOverride || defaultSupabase;
	const { data, error } = await supabase
		.from("locations")
		.delete()
		.eq("location_id", locationId);

	if (error) throw error;
	return data;
}

// stuff like this should really be in the backend
export async function grantUserPermissionToLocation({
	targetUserId,
	currentUserId,
	locationId,
	role,
	supabaseOverride,
}: {
	targetUserId: string;
	currentUserId: string;
	locationId: number;
	role: string;
	supabaseOverride?: SupabaseClient;
}) {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: isOwner, error: checkError } = await supabase
		.from("permissions")
		.select("id")
		.eq("user_id", currentUserId)
		.is("location_id", null)
		.maybeSingle();

	if (checkError || !isOwner) {
		throw new Error(
			"Unauthorized: Only Franchise Owners can grant permissions.",
		);
	}


	const { error: insertError } = await supabase
		.from("permissions").insert({
			user_id: targetUserId,
			location_id: locationId,
			role: role,
		});

	if (insertError) {
		console.error("Error granting permission:", insertError.message);
		throw new Error("Failed to grant permission.");
	}
}

export async function updateFranchise(
	originalFranchise: Franchise,
	updates: Partial<Franchise>,
	supabaseOverride?: SupabaseClient,
) {
	const supabase = supabaseOverride || defaultSupabase;

	const updated = {
		...originalFranchise,
		...updates,
	} as Franchise;

	const { data, error } = await supabase
		.from("franchises")
		.update(updated)
		.eq("franchise_id", originalFranchise.franchise_id)
		.select()
		.single();

	if (error) throw error;
	return data;
}

export function isLocationOpen(location: Location, now: Date): boolean {
	if (location.force_close) return false;

	const dayName = DAYS[now.getDay()];
	const openRaw = location[`${dayName}_open` as keyof Location] as string | undefined;
	const closeRaw = location[`${dayName}_close` as keyof Location] as string | undefined;

	if (!openRaw || !closeRaw) return false;

	const todayStr = formatInTimeZone(now, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");
	const stripTz = (t: string) => t.replace(/[+-].*$/, "").trim();
	const openTime = toDate(`${todayStr}T${stripTz(openRaw)}`, { timeZone: LOCATION_ORDERING_TIMEZONE });
	const closeTime = toDate(`${todayStr}T${stripTz(closeRaw)}`, { timeZone: LOCATION_ORDERING_TIMEZONE });

	return now >= openTime && now < closeTime;
}

export function isLocationOpenAtTime(location: Location, time: Date): boolean {
	const dayName = DAYS[time.getDay()];
	const openRaw = location[`${dayName}_open` as keyof Location] as string | undefined;
	const closeRaw = location[`${dayName}_close` as keyof Location] as string | undefined;

	if (!openRaw || !closeRaw) return false;

	const todayStr = formatInTimeZone(time, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");
	const stripTz = (t: string) => t.replace(/[+-].*$/, "").trim();
	const openTime = toDate(`${todayStr}T${stripTz(openRaw)}`, { timeZone: LOCATION_ORDERING_TIMEZONE });
	const closeTime = toDate(`${todayStr}T${stripTz(closeRaw)}`, { timeZone: LOCATION_ORDERING_TIMEZONE });

	return time >= openTime && time < closeTime;
}


// returns the open/close times (HH:mm) for a location on a given date string (yyyy-MM-dd in LOCATION_ORDERING_TIMEZONE)
// returns null for either value if the location has no hours configured for that day
export function getLocationHoursForDate(
	location: Location,
	dateStr: string,
): { open: string | null; close: string | null } {
	const date = toDate(`${dateStr}T00:00:00`, { timeZone: LOCATION_ORDERING_TIMEZONE });
	const dayName = DAYS[date.getDay()];
	const openRaw = location[`${dayName}_open` as keyof Location] as string | undefined;
	const closeRaw = location[`${dayName}_close` as keyof Location] as string | undefined;
	const stripTz = (t: string) => t.replace(/[+-].*$/, "").trim().slice(0, 5);
	return {
		open: openRaw ? stripTz(openRaw) : null,
		close: closeRaw ? stripTz(closeRaw) : null,
	};
}

// returns nearest preferred catering time given a clock time, and minimum notice hours
// if it is currently 7pm june 16, and the preferred time is 1 PM, and min notice hours is 48 hours,
// return timestamp of june 19 1 PM
export function getNearestPreferredTime(minimumNoticeHours: number, preferredTime: Date, now: Date): Date {
	const minimumTime = new Date(now.getTime() + minimumNoticeHours * 60 * 60 * 1000);

	const preferredTimeStr = formatInTimeZone(preferredTime, LOCATION_ORDERING_TIMEZONE, "HH:mm:ss");

	const minimumDateStr = formatInTimeZone(minimumTime, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");
	let candidate = toDate(`${minimumDateStr}T${preferredTimeStr}`, { timeZone: LOCATION_ORDERING_TIMEZONE });

	if (candidate < minimumTime) {
		const nextDay = new Date(minimumTime.getTime() + 24 * 60 * 60 * 1000);
		const nextDateStr = formatInTimeZone(nextDay, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");
		candidate = toDate(`${nextDateStr}T${preferredTimeStr}`, { timeZone: LOCATION_ORDERING_TIMEZONE });
	}

	return candidate;
}