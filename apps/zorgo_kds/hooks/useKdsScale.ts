'use client';

import { useEffect } from 'react';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';

export type KdsScale = KdsDeviceSettings['display']['scale'];

export const KDS_SCALE_ORDER: KdsScale[] = ['small', 'medium', 'large', 'xl'];

// Root font-size (px) per step. Tailwind sizes text AND spacing in rem, so setting the root
// font-size scales the whole UI together. 19.2px (large) = the old default 20%-larger look.
const SCALE_PX: Record<KdsScale, number> = {
	small: 16,
	medium: 17.6,
	large: 19.2,
	xl: 22.4,
};

/** Set the document root font-size so all rem-based sizing scales to the chosen step. */
export function useKdsScale(scale: KdsScale) {
	useEffect(() => {
		document.documentElement.style.fontSize = `${SCALE_PX[scale]}px`;
	}, [scale]);
}
