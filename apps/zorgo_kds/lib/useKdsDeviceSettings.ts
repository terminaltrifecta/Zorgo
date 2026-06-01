'use client';

import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';

/** KDS settings view — store already resolves defaults on load/update. */
export function useKdsDeviceSettings(): KdsDeviceSettings {
	return DeviceSettingsStore((s) => s.settings as KdsDeviceSettings);
}
