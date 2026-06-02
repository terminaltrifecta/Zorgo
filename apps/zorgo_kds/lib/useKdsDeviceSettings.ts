'use client';

import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { fetchDefaultSettingsByPlatform } from '@zorgo/universal/utils/deviceSettingsUtils';

/** KDS settings — store branch for active device; schema defaults until loaded. */
export function useKdsDeviceSettings(): KdsDeviceSettings {
	const settings = DeviceSettingsStore((s) => s.settings);
	return (settings as KdsDeviceSettings | null) ?? fetchDefaultSettingsByPlatform('kitchen_display');
}
