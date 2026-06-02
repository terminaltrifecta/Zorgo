import { create } from "zustand";
import { createJSONStorage, devtools, persist, type StateStorage } from "zustand/middleware";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import {
	KdsDeviceSettings,
	KioskDeviceSettings,
	PosDeviceSettings,
	type DeviceSettingsByPlatform,
	type DeviceSettingsDocument,
} from "../schemas/deviceSettingsSchemas";
import {
	applyPlatformPatch,
	buildStoredDocument,
	formatValidationError,
	readStoredDocument,
	resolvePlatformSettings,
} from "../utils/deviceSettingsUtils";
import { supabase as universalSupabase } from "../utils/supabase";
import { getStorage } from "../utils/misc";
import { fetchDefaultSettingsByPlatform } from "../utils/deviceSettingsUtils";
import { Platforms } from "../interfaces";
import { fetchSettingsByDeviceId } from "../utils/deviceSettingsUtils";
import { kdsDeviceSettingsSchema } from "../schemas/deviceSettingsSchemas";

let persistStorage: StateStorage = getStorage() as StateStorage;

export function setDeviceSettingsPersistStorage(storage: StateStorage) {
	persistStorage = storage;
}

let settingsChannel: RealtimeChannel | null = null;
let settingsChannelDeviceId: number | null = null;

function unsubscribeDeviceSettings(client: SupabaseClient) {
	if (!settingsChannel) return;
	try {
		client.removeChannel(settingsChannel);
	} catch {
		// ignore teardown errors
	}
	settingsChannel = null;
	settingsChannelDeviceId = null;
}

function subscribeDeviceSettings(
	client: SupabaseClient,
	deviceId: number,
	onChange: () => void,
) {
	if (settingsChannel && settingsChannelDeviceId === deviceId) return;

	unsubscribeDeviceSettings(client);
	settingsChannelDeviceId = deviceId;
	settingsChannel = client
		.channel(`device-settings-${deviceId}`)
		.on(
			"postgres_changes",
			{
				event: "*",
				schema: "public",
				table: "device_settings",
				filter: `device_id=eq.${deviceId}`,
			},
			() => {
				onChange();
			},
		)
		.subscribe();
}

interface DeviceSettingsState {
	supabaseClient: SupabaseClient;
	setSupabaseClient: (client: SupabaseClient) => void;
	platform: Platforms | null;

	deviceId: number | null;
	document: DeviceSettingsDocument;
	settings: {
		kitchen_display: KdsDeviceSettings;
	};
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number,
		 platform: Platforms, supabaseClient: SupabaseClient) => Promise<void>;
	reloadSettings: () => Promise<void>;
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
				settings: {
					kitchen_display: kdsDeviceSettingsSchema.parse({}),
				},
				loaded: false,
				error: null,

				reloadSettings: async () => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform) return;

					const defaults = resolvePlatformSettings(platform, {});
					const { data, error } = await supabaseClient
						.from("device_settings")
						.select("settings")
						.eq("device_id", deviceId)
						.maybeSingle();


					if (error) {
						console.warn("[DeviceSettingsStore] reload failed:", error.message);
						set({ error: error.message });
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

				initialize: async (deviceId, platform, supabaseClient) => {
					// 1. set all data we dont need to get from the cloud
					set({ deviceId, platform });

					console.log("fetching settings by device id", deviceId);
					const settings = await fetchSettingsByDeviceId(deviceId, supabaseClient);
			


					// 3. overwrite defaults with cloud data

					/*
					
					const client = get().supabaseClient;
					await get().reloadSettings();

					subscribeDeviceSettings(client, deviceId, () => {
						void get().reloadSettings();
					});
					
					*/
			
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, document, settings } = get();
					if (!deviceId || !platform || settings == null) return;

					let next;
					try {
						next = applyPlatformPatch(platform, settings, patch);
					} catch (err) {
						const message = formatValidationError(err);
						console.warn("[DeviceSettingsStore] validation failed:", message);
						set({ error: message });
						throw new Error(message);
					}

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
					unsubscribeDeviceSettings(get().supabaseClient);
					set({
						platform: null,
						deviceId: null,
						document: {},
						loaded: false,
						error: null,
					});
				},
			}),
			{
				name: "zorgo-device-settings-storesdfsedf",
				partialize: ({ deviceId, platform, document }) => ({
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
