import type { Component, OrderItem } from '@zorgo';

function hexToRgba(hex: string, alpha: number): string {
	const h = hex.replace('#', '');
	const r = parseInt(h.slice(0, 2), 16);
	const g = parseInt(h.slice(2, 4), 16);
	const b = parseInt(h.slice(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Muted, on-brand accent palette for color-coding kitchen components. Tuned to Zorgo's dark,
// neutral surfaces (#1E1E24 / #32323C): desaturated, medium-light pastels (Tailwind ~300s) that
// read as gentle accents instead of the old fully-saturated 500s. Cool / violet-leaning to echo
// Zorgo's own identity (Zirple violet → magenta), with a couple of warm tones for separation.
// Kept local rather than reusing the shared getRandomColor palette, which is tuned bold for
// avatars on light backgrounds and shouldn't be dragged toward pastel.
const COMPONENT_ACCENTS = [
	'#A78BFA', // violet
	'#818CF8', // indigo
	'#93C5FD', // blue
	'#7DD3FC', // sky
	'#67E8F9', // cyan
	'#5EEAD4', // teal
	'#6EE7B7', // emerald
	'#FDBA74', // soft orange
	'#FDA4AF', // rose
	'#F0ABFC', // fuchsia
] as const;

function accentForKey(key: string): string {
	let h = 0;
	for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
	return COMPONENT_ACCENTS[Math.abs(h) % COMPONENT_ACCENTS.length]!;
}

export function getComponentColorStyles(name: string, id?: number) {
	const hex = accentForKey(name || String(id ?? 0));
	return {
		hex,
		text: { color: hex },
		dot: { backgroundColor: hexToRgba(hex, 0.25), borderColor: hexToRgba(hex, 0.45), borderWidth: 1 },
		border: { borderColor: hexToRgba(hex, 0.35) },
		// Subtle, on-brand placement: a soft accent capsule + a whisper-thin row wash. The hue is
		// felt, not shouted, so text can stay neutral white against the dark surface.
		bar: { backgroundColor: hexToRgba(hex, 0.5) },
		tint: { backgroundColor: hexToRgba(hex, 0.06) },
	};
}

/** order_id → order_item_id → done */
export type ItemCompletionMap = Record<number, Record<number, boolean>>;

export function getAllowedComponents(
	item: OrderItem,
	includeCategoryIds: number[],
	excludeCategoryIds: number[],
	itemComponents: { item_id: number; component_id: number; servings_per_item: number }[],
	inventoryComponents: Component[],
): Array<{ component: Component; quantity: number }> {
	if (item.status === 'removed' || item.order_item_id == null) return [];

	const componentMap = new Map<number, { component: Component; quantity: number }>();

	const removedIds = new Set(
		(item.components || [])
			.filter((c) => c.quantity_servings === 0)
			.map((c) => c.id),
	);

	for (const row of itemComponents) {
		if (row.item_id !== item.item_id || removedIds.has(row.component_id)) continue;
		const meta = inventoryComponents.find((c) => c.id === row.component_id);
		if (!meta) continue;
		componentMap.set(row.component_id, {
			component: meta,
			quantity: row.servings_per_item || 1,
		});
	}

	for (const rule of item.selections || []) {
		for (const s of rule.selections) {
			if (s.type !== 'component') continue;
			const existing = componentMap.get(s.id);
			if (existing) {
				existing.quantity += s.quantity;
			} else {
				const meta = inventoryComponents.find((c) => c.id === s.id);
				componentMap.set(s.id, {
					component: meta ?? ({ id: s.id, name: s.name, component_type_id: 0 } as Component),
					quantity: s.quantity,
				});
			}
		}
	}

	const result: Array<{ component: Component; quantity: number }> = [];
	componentMap.forEach(({ component, quantity }) => {
		const typeId = component.component_type_id;
		let allowed = true;
		if (includeCategoryIds.length > 0) {
			allowed = includeCategoryIds.includes(typeId);
		} else if (excludeCategoryIds.length > 0) {
			allowed = !excludeCategoryIds.includes(typeId);
		}
		if (allowed) {
			result.push({ component, quantity: quantity * item.quantity });
		}
	});

	return result;
}
