import { create } from "zustand";
import {
	createJSONStorage,
	devtools,
	persist,
	type StateStorage,
} from "zustand/middleware";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { Platforms, type AppSource } from "../interfaces";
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
	settings: z.infer<
		(typeof platformSchemas)[keyof typeof platformSchemas]
	> | null;
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number, platform: Platforms) => Promise<void>;
	reloadSettings: () => Promise<void>;
	updateSettings: (
		patch: Partial<
			z.infer<(typeof platformSchemas)[keyof typeof platformSchemas]>
		>,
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
					const schema =
						platformSchemas[platform as keyof typeof platformSchemas];
					try {
						const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
						const cloud = (row?.settings ?? {}) as Partial<
							Record<AppSource, unknown>
						>;
						set({
							settings: schema.parse(cloud[platform as AppSource] ?? {}),
							loaded: true,
							error: null,
						});
					} catch (err) {
						set({ error: String(err), loaded: true });
					}
				},

				initialize: async (deviceId, platform) => {
					// Apply schema defaults synchronously so consumers never see null after init
					set({
						deviceId,
						platform,
						error: null,
						settings: platformSchemas[
							platform as keyof typeof platformSchemas
						].parse({}),
					});
					subscribeDeviceSettings(get().supabaseClient, deviceId, () => {
						void get().reloadSettings();
					});
					await get().reloadSettings();
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform || !(platform in platformSchemas)) return;
					const schema =
						platformSchemas[platform as keyof typeof platformSchemas];
					const next = schema.parse({ ...get().settings, ...patch });
					const previous = get().settings;

					// Optimistic: apply immediately
					set({ settings: next });

					try {
						const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
						await updateSettingsByDeviceId(
							deviceId,
							row,
							{ [platform]: next },
							supabaseClient,
						);
					} catch (err) {
						// Revert on failure
						set({ settings: previous, error: String(err) });
					}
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
