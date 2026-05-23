// Reads devices.settings JSONB on mount, validates through KdsDeviceSettingsSchema
// (which fills defaults for any missing keys), and writes back debounced on edit.

'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@zorgo/universal/utils/supabase';
import { KdsDeviceSettingsSchema, type KdsDeviceSettings } from '@zorgo/universal/schemas';

const WRITE_DEBOUNCE_MS = 500;
const DEFAULTS: KdsDeviceSettings = KdsDeviceSettingsSchema.parse({});

export function useDeviceSettings(deviceId: number | null | undefined) {
	const [settings, setSettings] = useState<KdsDeviceSettings>(DEFAULTS);
	const [loaded, setLoaded] = useState(false);
	const writeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (!deviceId) return;
		let cancelled = false;

		(async () => {
			const { data, error } = await supabase
				.from('devices')
				.select('settings')
				.eq('device_id', deviceId)
				.maybeSingle();
			if (cancelled) return;
			if (error) {
				console.warn('[useDeviceSettings] read failed:', error.message);
				setLoaded(true);
				return;
			}
			// parse() folds in defaults for any missing keys -> always safe to read.
			setSettings(KdsDeviceSettingsSchema.parse(data?.settings ?? {}));
			setLoaded(true);
		})();

		return () => {
			cancelled = true;
		};
	}, [deviceId]);

	// Patch a single setting locally + schedule a debounced write to devices.settings.
	const update = <K extends keyof KdsDeviceSettings>(key: K, value: KdsDeviceSettings[K]) => {
		setSettings((prev) => {
			const next = { ...prev, [key]: value };
			if (!deviceId) return next;
			if (writeTimer.current) clearTimeout(writeTimer.current);
			writeTimer.current = setTimeout(async () => {
				const { error } = await supabase
					.from('devices')
					.update({ settings: next })
					.eq('device_id', deviceId);
				if (error) console.warn('[useDeviceSettings] write failed:', error.message);
			}, WRITE_DEBOUNCE_MS);
			return next;
		});
	};

	return { settings, update, loaded };
}
