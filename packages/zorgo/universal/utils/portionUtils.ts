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
