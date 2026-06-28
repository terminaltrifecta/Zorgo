'use client';

import { Platforms } from '@zorgo/universal/interfaces';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { fetchDefaultSettingsByPlatform } from '@zorgo/universal/utils/deviceSettingsUtils';

export function getKdsDeviceSettings(): KdsDeviceSettings {
	const settings = DeviceSettingsStore.getState().settings as KdsDeviceSettings | null;
	return settings ?? fetchDefaultSettingsByPlatform(Platforms.KitchenDisplay);
}

export function defaultKdsCategoryFilter() {
	const { categoryFilter } = fetchDefaultSettingsByPlatform(Platforms.KitchenDisplay);
	return categoryFilter ?? { includeCategoryIds: [], excludeCategoryIds: [] };
}

/** KDS settings from DeviceSettingsStore (defaults until loaded). */
export function useKdsDeviceSettings(): KdsDeviceSettings {
	const settings = DeviceSettingsStore((s) => s.settings);
	return (
		(settings as KdsDeviceSettings | null) ??
		fetchDefaultSettingsByPlatform(Platforms.KitchenDisplay)
	);
}
