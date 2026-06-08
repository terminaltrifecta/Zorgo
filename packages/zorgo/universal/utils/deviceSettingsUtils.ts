import {
	kdsDeviceSettingsSchema,
	kioskDeviceSettingsSchema,
	posDeviceSettingsSchema,
} from "../schemas/deviceSettingsSchemas";
import { Platforms, type AppSource } from "../interfaces";
import type { SupabaseClient } from "@supabase/supabase-js";

export const platformSchemas = {
	[Platforms.KitchenDisplay]: kdsDeviceSettingsSchema,
	[Platforms.Pos]: posDeviceSettingsSchema,
	[Platforms.Kiosk]: kioskDeviceSettingsSchema,
} as const;

export function fetchDefaultSettingsByPlatform(platform: Platforms) {
	return platformSchemas[platform].parse({});
}

export async function fetchSettingsByDeviceId(deviceId: number, supabase: SupabaseClient) {
	const { data, error } = await supabase
		.from("device_settings")
		.select("*")
		.eq("device_id", deviceId)
		.maybeSingle();

	if (error) throw error;

	return data;
}

/** Row shape returned by {@link fetchSettingsByDeviceId}. */
export type DeviceSettingsRow = Awaited<ReturnType<typeof fetchSettingsByDeviceId>>;

export async function updateSettingsByDeviceId(
	deviceId: number,
	existingRow: DeviceSettingsRow,
	settings: Partial<Record<AppSource, unknown>>,
	supabase: SupabaseClient,
) {
	const current =
		existingRow?.settings && typeof existingRow.settings === "object"
			? (existingRow.settings as Partial<Record<AppSource, unknown>>)
			: {};

	const payload: Partial<Record<AppSource, unknown>> = { ...current, ...settings };

	const { data, error } = await supabase
		.from("device_settings")
		.upsert({ device_id: deviceId, settings: payload }, { onConflict: "device_id" })
		.select()
		.single();

	if (error) throw error;

	return data;
}
