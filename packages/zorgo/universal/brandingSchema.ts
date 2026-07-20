import { z } from "zod";
import Color from "color";
import type { FranchiseBranding } from "./interfaces";

// Single source of branding defaults + foreground derivation. Any path that
// turns a raw `franchise_branding` row into a FranchiseBranding goes through
// here so no consumer re-invents defaults or forgets to derive contrast text.

// Black on light bases, white on dark ones — same rule for defaults and fetched
// rows so a value can never render unreadable text.
const foregroundFor = (base: string) =>
	Color(base).isLight() ? "#000000" : "#FFFFFF";

// nullish + fallback: fills the default whether the field is missing (partial
// selects) or NULL (empty DB column).
const str = (d: string) => z.string().nullish().transform((v) => v ?? d);
const num = (d: number) => z.number().nullish().transform((v) => v ?? d);

export const BrandingSchema = z
	.object({
		design_id: num(0),
		franchise_id: num(0),
		primary: str("#9943E9"),
		accent: str("#6636BF"),
		backgroundBase: str("#EBEBEB"),
		fontFamily: str("Inter"),
		created_at: z.string().optional(),
		updated_at: z.string().optional(),
	})
	.transform((b) => ({
		...b,
		foreground: foregroundFor(b.backgroundBase),
		primaryForeground: foregroundFor(b.primary),
		accentForeground: foregroundFor(b.accent),
	}));

/** Fully-resolved branding for the empty/undefined case. */
export const DEFAULT_BRANDING: FranchiseBranding = BrandingSchema.parse({});

/** Raw row (or null/undefined) → fully-resolved, defaulted branding. */
export function parseBranding(row: unknown): FranchiseBranding {
	return BrandingSchema.parse(row ?? {});
}
