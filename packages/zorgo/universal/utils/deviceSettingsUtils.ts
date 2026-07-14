import {
	kdsDeviceSettingsSchema,
	kioskDeviceSettingsSchema,
	posDeviceSettingsSchema,
} from "../schemas/deviceSettingsSchemas";
import { Platforms, type DeviceSettings, type deviceSettingsJson } from "../interfaces";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DeviceSettingsRow = DeviceSettings;

export const platformSchemas = {
	[Platforms.KitchenDisplay]: kdsDeviceSettingsSchema,
	[Platforms.Pos]: posDeviceSettingsSchema,
	[Platforms.Kiosk]: kioskDeviceSettingsSchema,
} as const;

export function fetchDefaultSettingsByPlatform(platform: Platforms) {
	return platformSchemas[platform as keyof typeof platformSchemas].parse({});
}

export async function fetchSettingsByDeviceId(
	deviceId: number,
	supabase: SupabaseClient,
): Promise<DeviceSettingsRow | null> {
	const { data, error } = await supabase
		.from("device_settings")
		.select("*")
		.eq("device_id", deviceId)
		.maybeSingle();

	if (error) throw error;

	return data;
}

export async function updateSettingsByDeviceId(
	deviceId: number,
	existingRow: DeviceSettingsRow | null,
	settings: deviceSettingsJson,
	supabase: SupabaseClient,
) {
	const current =
		existingRow?.settings && typeof existingRow.settings === "object"
			? (existingRow.settings as deviceSettingsJson)
			: {};

	const payload: deviceSettingsJson = { ...current, ...settings };

	const { data, error } = await supabase
		.from("device_settings")
		.upsert({ device_id: deviceId, settings: payload }, { onConflict: "device_id" })
		.select()
		.single();

	if (error) throw error;

	return data;
}
