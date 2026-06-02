'use client';

import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { resolvePlatformSettings } from '@zorgo/universal/utils/deviceSettingsUtils';

/** KDS settings view — store resolves defaults on load/update; fall back when not yet loaded. */
export function useKdsDeviceSettings(): KdsDeviceSettings {
	const settings = DeviceSettingsStore((s) => s.settings as KdsDeviceSettings | null);
	return settings ?? resolvePlatformSettings('kitchen_display');
}
