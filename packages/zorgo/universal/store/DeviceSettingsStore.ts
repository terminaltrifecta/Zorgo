import { create } from "zustand";
import { createJSONStorage, devtools, persist, type StateStorage } from "zustand/middleware";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { Platforms, type deviceSettingsJson } from "../interfaces";
import { supabase as universalSupabase } from "../utils/supabase";
import { getStorage } from "../utils/misc";
import {
	fetchSettingsByDeviceId,
	platformSchemas,
	updateSettingsByDeviceId,
} from "../utils/deviceSettingsUtils";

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
	platform: Platforms | null;
	deviceId: number | null;
	settings: z.infer<(typeof platformSchemas)[keyof typeof platformSchemas]> | null;
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number, platform: Platforms) => Promise<void>;
	reloadSettings: () => Promise<void>;
	updateSettings: (
		patch: Partial<z.infer<(typeof platformSchemas)[keyof typeof platformSchemas]>>,
	) => Promise<void>;
	cleanup: () => void;
}

const useDeviceSettingsStore = create<DeviceSettingsState>()(
	devtools(
		persist(
			(set, get) => ({
				supabaseClient: universalSupabase,
				platform: null,
				deviceId: null,
				settings: null,
				loaded: false,
				error: null,

				reloadSettings: async () => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform || !(platform in platformSchemas)) return;
					try {
						const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
						const cloud = (row?.settings ?? {}) as deviceSettingsJson;
						set({
							settings: platformSchemas[
								platform as keyof typeof platformSchemas
							].parse(cloud[platform] ?? {}),
							loaded: true,
							error: null,
						});
					} catch (err) {
						set({
							error:
								err instanceof Error
									? err.message
									: "Failed to load device settings",
							loaded: true,
						});
					}
				},

				initialize: async (deviceId, platform) => {
					set({ deviceId, platform, error: null });
					subscribeDeviceSettings(get().supabaseClient, deviceId, () => {
						void get().reloadSettings();
					});
					await get().reloadSettings();
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, supabaseClient, settings } = get();
					if (!deviceId || !platform || !(platform in platformSchemas)) return;
					const nextPlatform = platformSchemas[
						platform as keyof typeof platformSchemas
					].parse({ ...(settings || {}), ...patch });
					
					// Optimistic UI update
					set({ settings: nextPlatform, error: null });

					const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
					const saved = await updateSettingsByDeviceId(
						deviceId,
						row,
						{ [platform]: nextPlatform },
						supabaseClient,
					);
					const cloud = (saved.settings ?? {}) as deviceSettingsJson;
					set({
						settings: platformSchemas[
							platform as keyof typeof platformSchemas
						].parse(cloud[platform] ?? {}),
						error: null,
					});
				},

				cleanup: () => {
					unsubscribeDeviceSettings(get().supabaseClient);
					set({
						platform: null,
						deviceId: null,
						settings: null,
						loaded: false,
						error: null,
					});
				},
			}),
			{
				name: "zorgo-device-settings-store",
				storage: createJSONStorage(() => persistStorage),
				partialize: ({ deviceId, platform }) => ({
					deviceId,
					platform,
				}),
			},
		),
		{ name: "DeviceSettingsStore" },
	),
);

export default useDeviceSettingsStore;
