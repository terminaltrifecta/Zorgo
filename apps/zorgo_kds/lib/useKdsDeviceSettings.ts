'use client';

import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';

/** KDS settings view — store resolves defaults on load/update; fall back when not yet loaded. */
export function useKdsDeviceSettings(): KdsDeviceSettings {
	const settings = DeviceSettingsStore((s) => s.settings.kitchen_display);
	return settings;
}
