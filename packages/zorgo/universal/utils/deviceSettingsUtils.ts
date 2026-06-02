import {
	kdsDeviceSettingsSchema,
	kioskDeviceSettingsSchema,
	posDeviceSettingsSchema,
} from "../schemas/deviceSettingsSchemas";
import type { AppSource, deviceSettingsJson } from "../interfaces";
import type { SupabaseClient } from "@supabase/supabase-js";

const schemas = {
	kitchen_display: kdsDeviceSettingsSchema,
	pos: posDeviceSettingsSchema,
	kiosk: kioskDeviceSettingsSchema,
} as const satisfies Record<AppSource, (typeof schemas)[AppSource]>;

export function fetchDefaultSettingsByPlatform(platform: AppSource) {
	return schemas[platform].parse({});
}

export async function fetchSettingsByDeviceId(deviceId: number, supabase: SupabaseClient) {
	const { data, error } = await supabase
		.from("device_settings")
		.select("*")
		.eq("device_id", deviceId)
		.single();

	if (error) throw error;

	return data;
}

/** Row shape returned by {@link fetchSettingsByDeviceId}. */
export type DeviceSettingsRow = Awaited<ReturnType<typeof fetchSettingsByDeviceId>>;

export async function updateSettingsByDeviceId(
	deviceId: number,
	existingRow: DeviceSettingsRow,
	settings: deviceSettingsJson,
	supabase: SupabaseClient,
) {
	const current =
		existingRow.settings && typeof existingRow.settings === "object"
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
