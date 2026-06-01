import { create } from "zustand";
import { createJSONStorage, devtools, persist, type StateStorage } from "zustand/middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
	type DeviceSettingsByPlatform,
	type DeviceSettingsDocument,
	type DeviceSettingsPlatform,
} from "../schemas/deviceSettingsSchemas";
import {
	applyPlatformPatch,
	buildStoredDocument,
	readStoredDocument,
	resolvePlatformSettings,
} from "../utils/deviceSettingsUtils";
import { supabase as universalSupabase } from "../utils/supabase";
import { getStorage } from "../utils/misc";

let persistStorage: StateStorage = getStorage() as StateStorage;

export function setDeviceSettingsPersistStorage(storage: StateStorage) {
	persistStorage = storage;
}

interface DeviceSettingsState {
	supabaseClient: SupabaseClient;
	setSupabaseClient: (client: SupabaseClient) => void;
	platform: DeviceSettingsPlatform | null;
	deviceId: number | null;
	document: DeviceSettingsDocument;
	settings: DeviceSettingsByPlatform[DeviceSettingsPlatform] | null;
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number, platform: DeviceSettingsPlatform) => Promise<void>;
	updateSettings: <P extends DeviceSettingsPlatform>(
		patch: Partial<DeviceSettingsByPlatform[P]>,
	) => Promise<void>;
	cleanup: () => void;
}

const useDeviceSettingsStore = create<DeviceSettingsState>()(
	devtools(
		persist(
			(set, get) => ({
				supabaseClient: universalSupabase,
				setSupabaseClient: (client) => set({ supabaseClient: client }),
				platform: null,
				deviceId: null,
				document: {},
				settings: null,
				loaded: false,
				error: null,

				initialize: async (deviceId, platform) => {
					const defaults = resolvePlatformSettings(platform, {});
					set({ deviceId, platform, loaded: false, error: null, document: {}, settings: defaults });

					const { data, error } = await get().supabaseClient
						.from("device_settings")
						.select("settings")
						.eq("device_id", deviceId)
						.maybeSingle();

					if (error) {
						console.warn("[DeviceSettingsStore] fetch failed:", error.message);
						set({ loaded: true, error: error.message, settings: defaults });
						return;
					}

					const document = readStoredDocument(data?.settings ?? {});
					set({
						document,
						settings: resolvePlatformSettings(platform, document[platform]),
						loaded: true,
						error: null,
					});
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, document, settings } = get();
					if (!deviceId || !platform || settings == null) return;

					const next = applyPlatformPatch(platform, settings, patch);
					const payload = buildStoredDocument(document, platform, next);

					const { error } = await get().supabaseClient
						.from("device_settings")
						.upsert({ device_id: deviceId, settings: payload }, { onConflict: "device_id" });

					if (error) {
						console.warn("[DeviceSettingsStore] write failed:", error.message);
						set({ error: error.message });
						return;
					}

					set({ document: readStoredDocument(payload), settings: next, error: null });
				},

				cleanup: () => {
					set({
						platform: null,
						deviceId: null,
						document: {},
						settings: null,
						loaded: false,
						error: null,
					});
				},
			}),
			{
				name: "zorgo-device-settings-store",
				partialize: ({ settings, deviceId, platform, document }) => ({
					settings,
					deviceId,
					platform,
					document,
				}),
				storage: createJSONStorage(() => persistStorage),
			},
		),
		{ name: "DeviceSettingsStore" },
	),
);

export default useDeviceSettingsStore;
