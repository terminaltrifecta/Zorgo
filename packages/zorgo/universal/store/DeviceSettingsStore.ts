import { create } from "zustand";
import { createJSONStorage, devtools, persist, type StateStorage } from "zustand/middleware";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import {
	deviceSettingsSchema,
	type DeviceSettingsByPlatform,
} from "../schemas/deviceSettingsSchemas";
import {
	fetchSettingsByDeviceId,
	updateSettingsByDeviceId,
	platformSchemas,
} from "../utils/deviceSettingsUtils";
import { Platforms, type DeviceSettings, type JsonValue } from "../interfaces";
import { supabase as universalSupabase } from "../utils/supabase";
import { getStorage } from "../utils/misc";

let persistStorage: StateStorage = getStorage() as StateStorage;

export function setDeviceSettingsPersistStorage(storage: StateStorage) {
	persistStorage = storage;
}

type SettingsPlatform = Platforms.KitchenDisplay | Platforms.Pos | Platforms.Kiosk;

function isSettingsPlatform(platform: Platforms): platform is SettingsPlatform {
	return platform in platformSchemas;
}

/** Resolved settings: schema defaults + sparse JSONB branch from the row. */
export function mergeDefaultAndCloudSettings(
	platform: SettingsPlatform,
	cloud?: JsonValue,
) {
	return platformSchemas[platform].parse(cloud ?? {});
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
	/** Raw `device_settings.settings` JSONB from Supabase. */
	settingsJson: NonNullable<DeviceSettings["settings"]>;
	settings: DeviceSettingsByPlatform[Platforms] | null;
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number, platform: Platforms) => Promise<void>;
	reloadSettings: () => Promise<void>;
	updateSettings: (patch: Partial<DeviceSettingsByPlatform[Platforms]>) => Promise<void>;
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
				settingsJson: {},
				settings: null,
				loaded: false,
				error: null,

				reloadSettings: async () => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform || !isSettingsPlatform(platform)) return;
					const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
					const settingsJson = deviceSettingsSchema.parse(row?.settings ?? {});
					set({
						settingsJson,
						settings: mergeDefaultAndCloudSettings(
							platform,
							settingsJson[platform],
						) as DeviceSettingsByPlatform[Platforms],
						loaded: true,
						error: null,
					});
				},

				initialize: async (deviceId, platform) => {
					set({ deviceId, platform, error: null });
					subscribeDeviceSettings(get().supabaseClient, deviceId, () => {
						void get().reloadSettings();
					});
					await get().reloadSettings();
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform || !isSettingsPlatform(platform)) return;
					const nextPlatform = platformSchemas[platform].parse(patch);
					const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
					const saved = await updateSettingsByDeviceId(
						deviceId,
						row,
						{ ...get().settingsJson, [platform]: nextPlatform },
						supabaseClient,
					);
					const settingsJson = deviceSettingsSchema.parse(saved.settings ?? {});
					set({
						settingsJson,
						settings: mergeDefaultAndCloudSettings(
							platform,
							settingsJson[platform],
						) as DeviceSettingsByPlatform[Platforms],
						error: null,
					});
				},

				cleanup: () => {
					unsubscribeDeviceSettings(get().supabaseClient);
					set({
						platform: null,
						deviceId: null,
						settingsJson: {},
						settings: null,
						loaded: false,
						error: null,
					});
				},
			}),
			{
				name: "zorgo-device-settings-store",
				storage: createJSONStorage(() => persistStorage),
				partialize: ({ deviceId, platform, settingsJson }) => ({
					deviceId,
					platform,
					settingsJson,
				}),
			},
		),
		{ name: "DeviceSettingsStore" },
	),
);

export default useDeviceSettingsStore;
