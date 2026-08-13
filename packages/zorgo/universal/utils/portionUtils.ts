import type { PortionGeometry, PortionScheme } from "../schemas";

// Portions — see docs/portions.md.
//
// The whole system rests on one invariant: ONE ROW PER COVERED SECTION, and each
// row's money and mass is that section's share. Coverage is row count, never a
// fraction's numerator. Everything here follows from that.

export function parsePortion(portion: string): { index: number; divisions: number } {
	const [index, divisions] = portion.split("/").map(Number) as [number, number];
	return { index, divisions };
}

/** A section's share of the whole. No portion = the whole item = 1. */
export function portionWeight(portion?: string | null): number {
	return portion ? 1 / parsePortion(portion).divisions : 1;
}

/**
 * Selection keys carry their portion as a suffix: `component:123@1/2`. A bare
 * key is the whole item, which is what every pre-portion key already is — so
 * existing state parses unchanged.
 */
export function portionKey(baseKey: string, portion?: string | null): string {
	return portion ? `${baseKey}@${portion}` : baseKey;
}

export function parsePortionKey(key: string): { baseKey: string; portion: string | null } {
	const at = key.indexOf("@");
	return at === -1
		? { baseKey: key, portion: null }
		: { baseKey: key.slice(0, at), portion: key.slice(at + 1) };
}

/**
 * A section's share of a whole-item upcharge, in cents. Rounds up, so covering
 * every section can cost a cent or two more than the whole — which is why a
 * selection covering everything collapses to a single portion-less row instead.
 */
export function splitUpcharge(cents: number, divisions: number): number {
	return Math.ceil(cents / divisions);
}

/** Every division count a scheme allows, for the picker's cut selector. */
export function divisionsFor(scheme: Pick<PortionScheme, "min_divisions" | "max_divisions">): number[] {
	const { min_divisions: min, max_divisions: max } = scheme;
	return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

// Derived from geometry + division count, so schemes carry no label data. The
// order matches the geometry's section order (see PortionGeometrySchema) — these
// are descriptions of a fixed numbering, not a place to re-order sections.
const GEOMETRY_LABELS: Record<PortionGeometry, Record<number, string[]>> = {
	radial: {
		2: ["Left", "Right"],
		4: ["Top left", "Bottom left", "Bottom right", "Top right"],
	},
	grid: {
		2: ["Left", "Right"],
		4: ["Top left", "Bottom left", "Top right", "Bottom right"],
	},
	linear: { 2: ["First half", "Second half"] },
	count: { 2: ["First half", "Second half"] },
};

/**
 * The one place a section index becomes words. The picker, the cart line, the
 * receipt and the KDS ticket all call this on the same scheme, so the index is
 * the only token the UI and the data share.
 */
export function portionLabel(
	portion: string | null | undefined,
	scheme: Pick<PortionScheme, "geometry">,
): string {
	if (!portion) return "Whole";
	const { index, divisions } = parsePortion(portion);
	return (
		GEOMETRY_LABELS[scheme.geometry][divisions]?.[index - 1] ??
		`Part ${index} of ${divisions}`
	);
}

/**
 * Expand per-section overrides on one keyed entity into one row per section —
 * how "no cheese on the left half" becomes a 0-serving row for that section and
 * a normal row for the rest. No overrides, or the same value on every section,
 * is a single whole-item row (§3 collapse).
 */
export function portionRows(
	baseKey: string,
	values: Record<string, number>,
	fallback: number,
): { portion: string | null; value: number }[] {
	const whole = values[baseKey] ?? fallback;
	const parts = Object.entries(values).flatMap(([key, value]) => {
		const parsed = parsePortionKey(key);
		return parsed.baseKey === baseKey && parsed.portion
			? [{ portion: parsed.portion, value }]
			: [];
	});
	if (!parts.length) return [{ portion: null, value: whole }];

	const { divisions } = parsePortion(parts[0]!.portion);
	const rows = Array.from({ length: divisions }, (_, i) => {
		const portion = `${i + 1}/${divisions}`;
		return {
			portion,
			value: parts.find((p) => p.portion === portion)?.value ?? whole,
		};
	});
	return rows.every((r) => r.value === rows[0]!.value)
		? [{ portion: null, value: rows[0]!.value }]
		: rows;
}

/** Weighted count of a rule's selections: two halves of one topping count as 1. */
export function selectionWeight(keys: string[]): number {
	return keys.reduce((sum, k) => sum + portionWeight(parsePortionKey(k).portion), 0);
}

/**
 * Spend `included_quantity` on selection keys in pick order. A topping is a
 * topping: it takes one included slot no matter how little of the pizza it covers,
 * so putting pepperoni on one half never leaves half a free slot behind to
 * discount everything else — and its rows share that one slot, so two halves of
 * pepperoni consume one included topping, not two. With no portions this is
 * exactly the old positional rule (`position < included ? 0 : basePrice`).
 */
export function weightedUpcharges(
	keys: string[],
	basePriceOf: (baseKey: string) => number,
	included: number,
): Map<string, number> {
	const out = new Map<string, number>();
	const slotOf = new Map<string, number>();
	for (const key of keys) {
		const { baseKey, portion } = parsePortionKey(key);
		if (!slotOf.has(baseKey)) slotOf.set(baseKey, slotOf.size);
		out.set(
			key,
			slotOf.get(baseKey)! < included
				? 0
				: Math.ceil(basePriceOf(baseKey) * portionWeight(portion)),
		);
	}
	return out;
}

/**
 * Re-express a portion under a different cut, for when the customer switches
 * from halves to quarters mid-order. Returns null when neither count divides the
 * other (halves → thirds), meaning the selection can't be carried over.
 */
export function remapPortion(portion: string, nextDivisions: number): string[] | null {
	const { index, divisions } = parsePortion(portion);
	if (divisions === nextDivisions) return [portion];

	if (nextDivisions % divisions === 0) {
		const per = nextDivisions / divisions;
		const first = (index - 1) * per + 1;
		return Array.from({ length: per }, (_, k) => `${first + k}/${nextDivisions}`);
	}
	if (divisions % nextDivisions === 0) {
		return [`${Math.ceil((index * nextDivisions) / divisions)}/${nextDivisions}`];
	}
	return null;
}
