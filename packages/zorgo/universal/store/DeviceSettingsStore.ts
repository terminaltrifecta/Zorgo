import { create } from "zustand";
import { createJSONStorage, devtools, persist, type StateStorage } from "zustand/middleware";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { ZodError } from "zod";
import {
	deviceSettingsSchema,
	kdsDeviceSettingsSchema,
	kioskDeviceSettingsSchema,
	posDeviceSettingsSchema,
	type DeviceSettingsByPlatform,
	type KdsDeviceSettings,
} from "../schemas/deviceSettingsSchemas";
import {
	fetchDefaultSettingsByPlatform,
	fetchSettingsByDeviceId,
} from "../utils/deviceSettingsUtils";
import type { AppSource, deviceSettingsJson } from "../interfaces";
import { supabase as universalSupabase } from "../utils/supabase";
import { getStorage } from "../utils/misc";

let persistStorage: StateStorage = getStorage() as StateStorage;

export function setDeviceSettingsPersistStorage(storage: StateStorage) {
	persistStorage = storage;
}

const platformSchemas = {
	kitchen_display: kdsDeviceSettingsSchema,
	pos: posDeviceSettingsSchema,
	kiosk: kioskDeviceSettingsSchema,
} as const;

function parsePlatformSettings<P extends AppSource>(
	platform: P,
	branch?: unknown,
): DeviceSettingsByPlatform[P] {
	return platformSchemas[platform].parse(branch ?? {}) as DeviceSettingsByPlatform[P];
}

function mergeKdsSettings(
	current: KdsDeviceSettings,
	patch: Partial<KdsDeviceSettings>,
): KdsDeviceSettings {
	const merged: Record<string, unknown> = {
		...current,
		...patch,
		printing: { ...current.printing, ...patch.printing },
		sounds: { ...current.sounds, ...patch.sounds },
		display: { ...current.display, ...patch.display },
	};
	if ("categoryFilter" in patch) {
		if (patch.categoryFilter === undefined) delete merged.categoryFilter;
		else merged.categoryFilter = patch.categoryFilter;
	}
	return kdsDeviceSettingsSchema.parse(merged);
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
	platform: AppSource | null;
	deviceId: number | null;
	document: deviceSettingsJson;
	settings: DeviceSettingsByPlatform[AppSource] | null;
	loaded: boolean;
	error: string | null;
	initialize: (deviceId: number, platform: AppSource, supabaseClient: SupabaseClient) => Promise<void>;
	reloadSettings: () => Promise<void>;
	updateSettings: (patch: Partial<DeviceSettingsByPlatform[AppSource]>) => Promise<void>;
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

				reloadSettings: async () => {
					const { deviceId, platform, supabaseClient } = get();
					if (!deviceId || !platform) return;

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

					const document = deviceSettingsSchema.parse(data?.settings ?? {});
					set({
						document,
						settings: parsePlatformSettings(platform, document[platform]),
						loaded: true,
						error: null,
					});
				},

				initialize: async (deviceId, platform, supabaseClient) => {
					set({ deviceId, platform, error: null });

					try {
						const row = await fetchSettingsByDeviceId(deviceId, supabaseClient);
						const document = deviceSettingsSchema.parse(row?.settings ?? {});
						set({
							document,
							settings: parsePlatformSettings(platform, document[platform]),
							loaded: true,
							error: null,
						});
					} catch (err) {
						const message =
							err instanceof ZodError
								? err.issues.map((issue) => issue.message).join(" ")
								: err instanceof Error
									? err.message
									: "Failed to load settings";
						console.warn("[DeviceSettingsStore] initialize failed:", message);
						set({
							document: {},
							settings: fetchDefaultSettingsByPlatform(platform),
							loaded: true,
							error: message,
						});
					}
				},

				updateSettings: async (patch) => {
					const { deviceId, platform, document, settings } = get();
					if (!deviceId || !platform || settings == null) return;

					let next: DeviceSettingsByPlatform[AppSource];
					try {
						if (platform === "kitchen_display") {
							next = mergeKdsSettings(
								settings as KdsDeviceSettings,
								patch as Partial<KdsDeviceSettings>,
							);
						} else {
							next = platformSchemas[platform].parse({
								...settings,
								...patch,
							}) as DeviceSettingsByPlatform[AppSource];
						}
					} catch (err) {
						const message =
							err instanceof ZodError
								? err.issues.map((issue) => issue.message).join(" ")
								: err instanceof Error
									? err.message
									: "Invalid settings";
						console.warn("[DeviceSettingsStore] validation failed:", message);
						set({ error: message });
						throw new Error(message);
					}

					const payload = { ...document, [platform]: next };

					const { error } = await get().supabaseClient
						.from("device_settings")
						.upsert({ device_id: deviceId, settings: payload }, { onConflict: "device_id" });

					if (error) {
						console.warn("[DeviceSettingsStore] write failed:", error.message);
						set({ error: error.message });
						return;
					}

					set({
						document: deviceSettingsSchema.parse(payload),
						settings: next,
						error: null,
					});
				},

				cleanup: () => {
					unsubscribeDeviceSettings(get().supabaseClient);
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
