import { create } from "zustand";
import { User, SupabaseClient } from "@supabase/supabase-js";
import { supabase, supabase as universalSupabase } from "../utils/supabase";
import { DeviceRecord, Franchise, Location, LocationClosure } from "../interfaces";
import {
	fetchLocationClosuresForLocations,
	isLocationOrderingBlockedAt,
} from "../utils/locationOrderingAvailability";
import { devtools, persist, createJSONStorage } from "zustand/middleware";
import { AuthStore } from "./AuthStore";
import { trackPosTelemetry } from "../utils/trackPosTelemetry";

interface LocationState {
	selectedLocation: Location | null;
	locations: Location[];
	franchises: Franchise[];
	forceClose: boolean | null;
	supabaseClient: SupabaseClient;
	logLevel: number;

	device: DeviceRecord | null;
	user: User | undefined;
	franchiseId?: number;

	fetchLocations: () => Promise<Location[]>;
	refreshAccessContext: () => Promise<Location[]>;

	setSupabaseClient: (client: SupabaseClient) => void;
	initialize: ({
		device,
		user,
		franchiseId,
		apiKey,
	}: {
		device?: DeviceRecord;
		user?: User;
		franchiseId?: number;
		apiKey?: string;
	}) => Promise<void>;
	setSelectedLocation: (location: Location) => void;
	fetchForceClose: () => Promise<void>;
	setForceClose: (value: boolean) => Promise<void>;
	setFranchiseId: (franchiseId: number) => void;
	updateLocation: (
		locationId: number,
		updates: Partial<Location>,
	) => Promise<void>;

	getLocationsByFranchise: (franchiseId: number) => Promise<Location[]>;
	getLocationsById: () => Promise<Location>;
	getLocationsByUser: () => Promise<Location[]>;

	createLocation: (
		franchiseId: number,
		locationData: Partial<Location>,
	) => Promise<Location>;
	deleteLocation: (locationId: number) => Promise<void>;
	grantPermission: (
		targetUserId: string,
		role: string,
		locationId: number | null,
	) => Promise<void>;
	syncSelectedLocation: () => Promise<void>;

	/** Rows from `location_closures` for current franchise locations (refetched with locations). */
	locationClosures: LocationClosure[];
	/** Selected location can accept standard orders at the current instant (weekly hours, force_close, closures). */
	isOpen: boolean;
	fetchLocationClosures: () => Promise<void>;
	recomputeIsOpen: () => void;

	getFranchises: () => Promise<void>;
	getFranchiseFromApiKey: (apiKey: string) => Promise<void>; // used for websites

	updateFranchise: (
		franchiseId: number,
		updates: Partial<Franchise>,
	) => Promise<void>;
}

export const useLocationStore = create<LocationState>()(
	persist(
		devtools((set, get) => ({
			logLevel: 2, // 1 for information, 2 for warnings, 3 for errors
			selectedLocation: null,

			franchises: [],

			user: undefined,
			franchiseId: undefined,
			device: null,

			forceClose: null,
			locations: [],
			locationClosures: [],
			isOpen: false,
			supabaseClient: universalSupabase,

			fetchLocationClosures: async () => {
				const locs = get().locations;
				const ids = locs.map((l) => l.location_id);
				const rows = await fetchLocationClosuresForLocations(get().supabaseClient, ids);
				set({ locationClosures: rows });
				get().recomputeIsOpen();
			},

			recomputeIsOpen: () => {
				const sel = get().selectedLocation;
				const closures = get().locationClosures;
				if (!sel || sel.location_id === 0) {
					set({ isOpen: false });
					return;
				}
				const blocked = isLocationOrderingBlockedAt(new Date(), sel, closures, {
					kind: "orders",
					blockIfInPast: false,
				});
				set({ isOpen: !blocked });
			},

			setSupabaseClient: (client: SupabaseClient) => {
				set({ supabaseClient: client });
			},

			refreshAccessContext: async () => {
				const locations = await get().fetchLocations();
				await get().syncSelectedLocation();
				return locations;
			},

			initialize: async ({
				device,
				user,
				franchiseId,
				apiKey,
			}: {
				device?: DeviceRecord;
				user?: User;
				franchiseId?: number;
				apiKey?: string;
			}) => {
				if (user !== undefined) set({ user });
				if (franchiseId !== undefined) set({ franchiseId });
				if (device !== undefined) set({ device });

				if (get().logLevel <= 1) {
					console.log("[LocationStore] initialize", {
						deviceId: device?.device_id,
						userEmail: user?.email,
						franchiseId,
					});
				}

				if (apiKey) {
					await get().getFranchiseFromApiKey(apiKey);
				}

				await get().refreshAccessContext();
			},

			fetchLocations: async () => {
				const logLevel = get().logLevel;

				const device = get().device;
				const franchiseId = get().franchiseId;
				const user = get().user;

				try {
				// first prefer the authenticated user's permissions, including device-auth users
				if (user) {
					if (logLevel <= 1)
						console.log(
							"[LocationStore.fetchLocations] resolving locations by current user:",
							user.email,
						);

					try {
						const locations = await get().getLocationsByUser();
						await get().getFranchises();
						const currentSelectedLocation = get().selectedLocation;
						const preferredLocation =
							locations.find(
								(location) =>
									location.location_id === currentSelectedLocation?.location_id,
							) ??
							locations.find(
								(location) =>
									location.location_id === device?.location_id,
							) ??
							locations[0] ??
							null;
						set({
							locations,
							selectedLocation: preferredLocation,
							franchiseId: preferredLocation?.franchise_id,
						});
						return locations;
					} catch (err) {
						console.error("[LocationStore.fetchLocations] getLocationsByUser failed:", err);
						set({
							locations: [],
							selectedLocation: null,
							franchiseId: undefined,
							franchises: [],
						});
						return [];
					}
				}

				// then fall back to the device's assigned home location
				else if (device) {
					if (logLevel <= 1) {
						console.log(
							"[LocationStore.fetchLocations] falling back to device home location",
							device.device_id,
						);
					}

					const loc = await get().getLocationsById();
					set({
						locations: [loc],
						selectedLocation: loc,
						franchiseId: loc.franchise_id,
					});
					trackPosTelemetry("location", "resolved_by_device", undefined, {
						location_id: loc.location_id,
						franchise_id: loc.franchise_id,
					});
					return [loc];
				}

				// then franchiseId for websites
				else if (franchiseId) {
					if (logLevel <= 1)
						console.log(
							"[LocationStore.fetchLocations] resolving locations by franchise id:",
							franchiseId,
						);

					const locations = await get().getLocationsByFranchise(franchiseId);
					set({ locations });
					return locations;
				}


				console.warn("[LocationStore.fetchLocations] no context available, skipping");
				set({ locations: [] });
				return [];
				} finally {
					await get().fetchLocationClosures();
				}
			},

			syncSelectedLocation: async () => {
				// Makes sure that the selected location has its details updated with the latest data.
				const currentSelectedLocation = get().selectedLocation;
				const locations = get().locations;

				if (currentSelectedLocation && locations.length > 0) {
					const freshLocation = locations.find(
						(loc) => loc.location_id === currentSelectedLocation.location_id,
					);
					if (freshLocation) {
						// Update selectedLocation with fresh data to ensure all fields are present
						set({ selectedLocation: freshLocation });
					}
				}
				get().recomputeIsOpen();
			},

			// requires locationId
			fetchForceClose: async () => {
				const client = get().supabaseClient;
				const { data, error } = await client
					.from("locations")
					.select("force_close")
					.eq("location_id", get().selectedLocation?.location_id);

				if (error) throw error;

				set({ forceClose: data as unknown as boolean });
			},

			// requires locationId
			setForceClose: async (value: boolean) => {
				const client = get().supabaseClient;
				const { data, error } = await client
					.from("locations")
					.update({ force_close: value })
					.eq("location_id", get().selectedLocation?.location_id);

				if (error) throw error;

				set({ forceClose: value });
			},

			getLocationsByUser: async () => {
				const client = get().supabaseClient;
				const userId = get().user?.id;
				const deviceLocationId = get().device?.location_id;

				if (!userId) return [];

				// 1. Get permissions from permissions table
				const { data: permissions, error: permError } = await client
					.from("permissions")
					.select("franchise_id, location_id")
					.eq("user_id", userId);

				if (permError) throw permError;
				if (!permissions || permissions.length === 0) {
					if (deviceLocationId) {
						const location = await get().getLocationsById();
						return location ? [location] : [];
					}
					return [];
				}

				// 2. Sort permissions into franchise ids and location ids
				const franchiseIds = permissions
					.filter((p) => !p.location_id)
					.map((p) => p.franchise_id);

				const specificLocationIds = permissions
					.filter((p) => p.location_id)
					.map((p) => p.location_id);

				// 3. Fetch the specific locations matching those ids
				const queryConditions: string[] = [];

				if (franchiseIds.length > 0) {
					queryConditions.push(`franchise_id.in.(${franchiseIds.join(",")})`);
				}
				if (specificLocationIds.length > 0) {
					queryConditions.push(
						`location_id.in.(${specificLocationIds.join(",")})`,
					);
				}

				// Handle edge case where nothing is found
				if (queryConditions.length === 0) return [];

				const { data, error } = await client
					.from("locations")
					.select("*")
					.or(queryConditions.join(","));

				if (error) throw error;
				return data;
			},

			getLocationsById: async () => {
				const { logLevel } = get();
				const deviceLocationId = get().device?.location_id;
				const client = get().supabaseClient;

				const { data: location, error: locationIdError } = await client
					.from("locations")
					.select("*")
					.eq("location_id", deviceLocationId)
					.single();

				if (locationIdError || !location) {
					logLevel <= 3 &&
						console.warn(
							"[LocationStore] getLocationsById:",
							locationIdError?.message,
						);
				}

				if (!location) {
					throw new Error(
						locationIdError?.message ?? "Device home location not found",
					);
				}

				set({ locations: [location] });
				return location;
			},

			// Get locations by franchise ID
			getLocationsByFranchise: async (franchiseId: number) => {
				const client = get().supabaseClient;

				const { data, error } = await client
					.from("locations")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (error) throw error;

				return data;
			},

			setFranchiseId: (franchiseId: number) => {
				const currentSelectedLocation = get().selectedLocation;
				// Clear selectedLocation if it belongs to a different franchise,
				// then auto-select the first available location for the new franchise
				// so that any subscribers keyed on selectedLocation?.location_id
				// (e.g. TableStore) pick up the change automatically.
				if (
					currentSelectedLocation &&
					currentSelectedLocation.franchise_id !== franchiseId
				) {
					const newLocation =
						get().locations.find((loc) => loc.franchise_id === franchiseId) ??
						null;
					if (get().logLevel <= 1) {
						console.log(
							`[LocationStore] Franchise changed from ${currentSelectedLocation.franchise_id} to ${franchiseId}; auto-selecting location ${newLocation?.location_id ?? "none"}.`,
						);
					}
					set({ franchiseId, selectedLocation: newLocation });
					get().recomputeIsOpen();
				} else {
					set({ franchiseId });
				}
			},

			// setter
			setSelectedLocation: (location: Location) => {
				// Virtual "All Locations" sentinel — not in the locations array
				if (location.location_id === 0) {
					set({
						selectedLocation: location,
						franchiseId: location.franchise_id,
					});
					trackPosTelemetry("location", "selected_virtual_all", undefined, {
						franchise_id: location.franchise_id,
					});
					get().recomputeIsOpen();
					return;
				}

				const currentFranchiseId = get().franchiseId;
				// Validate location belongs to current franchise
				if (location.franchise_id !== currentFranchiseId) {
					console.warn(
						`[LocationStore] Attempted to select location ${location.location_id} from franchise ${location.franchise_id}, but current franchise is ${currentFranchiseId}. Clearing selection.`,
					);
				}

				// Try to find a fresh version of this location from the locations array
				// This ensures we always use the most up-to-date location data with all fields
				const freshLocation = get().locations.find(
					(loc) => loc.location_id === location.location_id,
				);

				if (!freshLocation) {
					console.error(`Location ${location.location_id} not found in locations array`);
					return;
				}

				set({
					selectedLocation: freshLocation,
					franchiseId: freshLocation.franchise_id
				});
				trackPosTelemetry("location", "selected", undefined, {
					location_id: freshLocation.location_id,
					franchise_id: freshLocation.franchise_id,
				});
				get().recomputeIsOpen();
			},
			// Update a location's details
			updateLocation: async (
				locationId: number,
				updates: Partial<Location>,
			) => {
				const client = get().supabaseClient;

				// Remove location_name if present (public schema uses 'name')
				const { location_name, ...cleanUpdates } = updates as any;
				if (location_name && !cleanUpdates.name) {
					cleanUpdates.name = location_name;
				}

				const { data, error } = await client
					.from("locations")
					.update(cleanUpdates)
					.eq("location_id", locationId)
					.select()
					.single();

				if (error) {
					console.error("Error updating location:", error.message, error.code);
					throw new Error(error.message || "Failed to update location");
				}

				// Update local state
				const locations = get().locations.map((loc) =>
					loc.location_id === locationId ? { ...loc, ...data } : loc,
				);
				set({ locations });

				// Update selected location if it's the one being updated
				const selectedLocation = get().selectedLocation;
				if (selectedLocation?.location_id === locationId) {
					set({ selectedLocation: { ...selectedLocation, ...data } });
				}

				get().recomputeIsOpen();
				return data;
			},

			createLocation: async (
				franchiseId: number,
				locationData: Partial<Location>,
			) => {
				const client = get().supabaseClient;
				let userId = get().user?.id;

				// 1. Ensure User is authenticated
				if (!userId) {
					const { data: userData, error: userError } =
						await client.auth.getUser();
					if (userError || !userData.user)
						throw new Error(
							"Cannot create location without authenticated user",
						);
					userId = userData.user.id;
					set({ user: userData.user });
				}

				// 2. Ensure user has franchise wide access before letting them make a new location
				const { data: ownerPerms, error: permError } = await client
					.from("permissions")
					.select("id")
					.eq("user_id", userId)
					.eq("franchise_id", franchiseId)
					.is("location_id", null)
					.maybeSingle();

				if (permError) {
					console.error("Error verifying permissions:", permError.message);
					throw new Error("Failed to verify permissions.");
				}

				if (!ownerPerms) {
					throw new Error(
						"Unauthorized: Only Franchise Owners can create new locations.",
					);
				}

				// 3. Create the location
				const { data: newLocation, error: locError } = await client
					.from("locations")
					.insert({
						franchise_id: franchiseId,
						user_id: userId, // todo: remove this once we check for dependencies and can safely drop the column
						name: locationData.name || "New Location",
						...locationData,
					})
					.select()
					.single();

				if (locError) {
					console.error(
						"Error creating location:",
						locError.message,
						locError.code,
					);
					throw new Error(locError.message || "Failed to create location");
				}

				// 4. Update local state
				set({ locations: [...get().locations, newLocation] });
				await get().fetchLocationClosures();
				return newLocation;
			},

			// Delete a location
			deleteLocation: async (locationId: number) => {
				const client = get().supabaseClient;

				// Ensure user is initialized (for RLS to work)
				const {
					data: { user },
				} = await client.auth.getUser();
				if (!user) {
					throw new Error(
						"Cannot delete location without an authenticated user.",
					);
				}

				const { data, error } = await client
					.from("locations")
					.delete()
					.eq("location_id", locationId)
					.select(); // Select the deleted rows to confirm deletion

				if (error) {
					console.error("Error deleting location:", error.message);
					// This will catch DB errors, network issues, etc.
					throw new Error(
						"An error occurred while trying to delete the location.",
					);
				}

				// If RLS prevents deletion, `data` will be an empty array.
				if (!data || data.length === 0) {
					console.warn(
						`Deletion blocked for location ${locationId}, likely due to RLS policy.`,
					);
					throw new Error(
						"You do not have permission to delete this location, or it does not exist.",
					);
				}

				// Remove from local state
				const locations = get().locations.filter(
					(loc) => loc.location_id !== locationId,
				);
				set({ locations });

				// Clear selected location if it was deleted
				const selectedLocation = get().selectedLocation;
				if (selectedLocation?.location_id === locationId) {
					set({ selectedLocation: null });
				}

				await get().fetchLocationClosures();
			},

			grantPermission: async (
				targetUserId: string,
				role: string,
				locationId: number | null,
			) => {
				const client = get().supabaseClient;
				const franchiseId = get().franchiseId;
				const currentUserId = get().user?.id;

				if (!currentUserId || !franchiseId) {
					throw new Error(
						"Cannot grant permissions: Missing user or franchise context.",
					);
				}

				// 1. Security Check: Verify current user is a Franchise Owner
				const { data: isOwner, error: checkError } = await client
					.from("permissions")
					.select("id")
					.eq("user_id", currentUserId)
					.eq("franchise_id", franchiseId)
					.is("location_id", null)
					.maybeSingle();

				if (checkError || !isOwner) {
					throw new Error(
						"Unauthorized: Only Franchise Owners can grant permissions.",
					);
				}

				// 2. Grant the permission
				const { error: insertError } = await client.from("permissions").insert({
					user_id: targetUserId,
					franchise_id: franchiseId, // ALWAYS include this
					location_id: locationId, // Can be null (for new owners) or set (for managers)
					role: role,
				});

				if (insertError) {
					console.error("Error granting permission:", insertError.message);
					throw new Error("Failed to grant permission.");
				}

			},

			/**
			 * Fetches the franchises for the current user.
			 * Should only be called if a user exists
			 */
			getFranchises: async () => {
				const client = get().supabaseClient;
				let userId = get().user?.id;

				// If we don't have a user yet, try to hydrate from Supabase auth.
				if (!userId) {
					const { data, error } = await client.auth.getUser();

					if (error || !data?.user) {
						console.error("Error fetching user:", error?.message);
						return;
					}

					// flow can proceed
					set({ user: data.user });
					userId = data.user.id;
				}

				try {
					const { data: permissions, error } = await client
						.from("permissions")
						.select("*")
						.eq("user_id", userId);

					if (!permissions || error) {
						get().logLevel <= 3 &&
							console.error("Error fetching permissions:", error);
						set({ franchises: [], franchiseId: undefined });
						return;
					}

					if (permissions.length === 0) {
						set({ franchises: [], franchiseId: undefined });
						return;
					}

					if (get().logLevel <= 1) {
						console.log(
							"[GET FRANCHISES] permission rows:",
							permissions?.length ?? 0,
						);
					}

					// get information about the franchises
					const franchiseIds = Array.from(
						new Set(permissions.map((p) => p.franchise_id)),
					);
					const { data: franchises, error: franchiseError } = await client
						.from("franchises")
						.select("*")
						.in("franchise_id", franchiseIds);

					if (franchiseError || !franchises) {
						console.error("Error fetching franchises:", franchiseError);
						return;
					}

					const franchiseId =
						get().selectedLocation?.franchise_id ??
						franchises[0]?.franchise_id;

					if (franchiseId == null) {
						set({ franchises, franchiseId: undefined });
						return;
					}

					set({
						franchiseId,
						franchises,
					});
					if (get().logLevel <= 1) {
						console.log(
							"[GET FRANCHISES] franchise id:",
							permissions[0]?.franchise_id,
						);
					}
				} catch (err) {
					console.error("Error fetching franchiseId:", err);
					set({ franchiseId: undefined, franchises: [] });
				}

			},

			getFranchiseFromApiKey: async (apiKey: string) => {

				if (!apiKey) throw new Error("API key is required");

				const { data, error } = await supabase
					.from("api_keys")
					.select("franchise_id, allowed_domains, is_active")
					.eq("key_value", apiKey)
					.eq("is_active", true)
					.single();

				if (error || !data || !data.franchise_id) {
					throw new Error("Trouble finding franchise for API key");
				}

				set({ franchiseId: data.franchise_id });
			},

			updateFranchise: async (
				franchiseId: number,
				updates: Partial<Franchise>,
			) => {
				const client = get().supabaseClient;

				// Only send fields that exist in the database
				const dbUpdates: Record<string, any> = {};
				if (updates.name !== undefined) dbUpdates.name = updates.name;

				const { data, error } = await client
					.from("franchises")
					.update(dbUpdates)
					.eq("franchise_id", franchiseId)
					.select()
					.single();

				if (error) {
					console.error(
						"Error updating franchise:",
						error.message,
						error.code,
						error.details,
					);
					throw new Error(error.message || "Failed to update franchise");
				}

				// Update the franchises array
				set((state) => ({
					franchises: state.franchises.map((entry) =>
						entry.franchise_id === franchiseId ? { ...entry, ...data } : entry,
					),
				}));
			},
		})),
		{
			name: "location",
			version: 1,
			migrate: (persistedState: any) => persistedState ?? {},
			storage: createJSONStorage(() => getStorage()),
			partialize: (state) => {
				return {
					selectedLocation: state.selectedLocation,
					franchiseId:
						state.franchiseId ?? state.selectedLocation?.franchise_id,
					forceClose: state.forceClose,
				};
			},
		},
	),
);

function getStorage() {
	// Check if we're in a browser environment (web)
	// Using globalThis avoids needing DOM types in tsconfig
	const global = globalThis as any;
	if (
		typeof global.window !== "undefined" &&
		typeof global.window.localStorage !== "undefined"
	) {
		// Web - use localStorage (zustand's default)
		return global.window.localStorage;
	}

	// Check if we're in React Native
	const isReactNative =
		global?.navigator?.product === "ReactNative" ||
		(typeof global?.document === "undefined" && typeof process === "undefined");

	if (isReactNative) {
		try {
			// React Native - use AsyncStorage
			return require("@react-native-async-storage/async-storage").default;
		} catch {
			// AsyncStorage not available, return undefined (no persistence)
			return undefined;
		}
	}

	// Node.js/server environment - no persistence
	return undefined;
}

export default useLocationStore;
export const useGetLocations = () => {
	return useLocationStore((state) => state.locations);
};
export const useGetSelectedLocation = () => {
	return useLocationStore((state) => state.selectedLocation);
};
export const useSetSelectedLocation = () => {
	return useLocationStore((state) => state.setSelectedLocation);
};
export const useFetchLocations = () => {
	return useLocationStore((state) => state.fetchLocations());
};
