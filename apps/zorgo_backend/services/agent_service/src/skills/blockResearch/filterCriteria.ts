import { differenceInCalendarDays } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cheap local reject filter for block-batch sales scanning (ZOR-355).
 *
 * Runs against every candidate a Nearby Search block scan turns up, before any
 * paid AI research (eligibilityResearch) is spent on it. See:
 *  - docs/adr/0005-batch-research-safety-constraints.md (skip-fresh, upsert-not-bulk-insert rules)
 *  - docs/adr/0006-batch-preview-commit-split.md (preview runs this filter synchronously per block)
 *
 * This is deliberately a hand-edited data structure, not a config system — the chain
 * and template-site lists below are meant to be extended by just adding a line.
 */

// ---------------------------------------------------------------------------
// Reject categories
// ---------------------------------------------------------------------------

export type RejectCategory =
	| "chain"
	| "coffee_shop"
	| "closed_business"
	| "already_contacted"
	| "already_fresh"
	| "template_site_operator";

export interface ClassificationResult {
	verdict: "survivor" | "reject";
	category?: RejectCategory;
	reason?: string;
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/** Subset of a Google Places Nearby Search result this filter reads. */
export interface NearbySearchCandidate {
	place_id: string;
	name: string;
	/** Google Places `types` array, e.g. ["restaurant", "cafe", "food", "point_of_interest"]. */
	types?: string[];
	/** Present on a standard Nearby Search response — no Place Details call needed for this field. */
	business_status?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY";
}

/**
 * The subset of an existing `leads` row this filter needs, for the
 * already-contacted / already-fresh checks.
 *
 * Design choice: `classifyCandidate` takes this as a plain, pre-fetched param rather
 * than a Supabase client + place_id. That keeps the classifier itself pure and
 * synchronous — easy to unit test with plain objects, no Supabase mocking required.
 * `fetchExistingLeadByPlaceId` below is the one place that talks to Supabase; callers
 * (the future preview endpoint) are expected to batch-fetch leads for a whole block
 * in one query and pass the relevant row in per-candidate, rather than calling that
 * helper once per restaurant.
 */
export interface ExistingLeadInfo {
	pipeline_stage: string | null;
	researched_at: string | null;
}

export interface ClassifyCandidateInput {
	place: NearbySearchCandidate;
	/**
	 * Place Details only — Nearby Search does not return `website`. Fetching it is a
	 * caller-side concern; this function stays pure and never fetches it itself. Pass
	 * `undefined` if the caller hasn't done a Details lookup yet (the template-site
	 * check is simply skipped in that case).
	 */
	website?: string | null;
	/** Pre-fetched `leads` row for this `place_id`, or `null`/`undefined` if none exists. */
	existingLead?: ExistingLeadInfo | null;
	/** Defaults to `new Date()`; overridable for deterministic tests. */
	now?: Date;
}

// ---------------------------------------------------------------------------
// Chain list — hand-edited, extend by adding a line
// ---------------------------------------------------------------------------

/**
 * Lowercase substrings matched against the candidate's `name`. Kept flat and
 * ungrouped-by-type on purpose: a chain is a chain regardless of whether it also
 * happens to be a coffee shop (see the coffee/donut section below).
 */
const KNOWN_CHAINS: readonly string[] = [
	// Quick-service / fast food
	"mcdonald",
	"burger king",
	"wendy's",
	"wendys",
	"taco bell",
	"kfc",
	"kentucky fried chicken",
	"popeyes",
	"chick-fil-a",
	"chick fil a",
	"sonic drive",
	"arby's",
	"arbys",
	"jack in the box",
	"in-n-out",
	"in n out",
	"whataburger",
	"five guys",
	"shake shack",
	"chipotle",
	"panda express",
	"del taco",
	"carl's jr",
	"carls jr",
	"hardee's",
	"hardees",
	"white castle",
	"raising cane",
	// Sandwich / sub
	"subway",
	"jimmy john's",
	"jimmy johns",
	"jersey mike's",
	"jersey mikes",
	"firehouse subs",
	"potbelly",
	// Pizza
	"domino's",
	"dominos",
	"pizza hut",
	"papa john's",
	"papa johns",
	"little caesars",
	"papa murphy's",
	"papa murphys",
	// Casual / family dining
	"denny's",
	"dennys",
	"ihop",
	"applebee's",
	"applebees",
	"chili's",
	"chilis",
	"olive garden",
	"outback steakhouse",
	"red lobster",
	"texas roadhouse",
	"cracker barrel",
	"buffalo wild wings",
	"panera bread",
	// Coffee / donut (also caught by the cafe `types` check, but named here so a
	// restaurant that lists itself under a non-cafe type is still caught)
	"starbucks",
	"dunkin",
	"tim hortons",
	"krispy kreme",
	"peet's coffee",
	"peets coffee",
];

// ---------------------------------------------------------------------------
// Coffee-specific Google Places types
// ---------------------------------------------------------------------------

const COFFEE_SHOP_TYPES: readonly string[] = ["cafe", "coffee_shop"];

// ---------------------------------------------------------------------------
// Template-site-operator domains — hand-edited, extend by adding a line
// ---------------------------------------------------------------------------

/**
 * Domains (or domain suffixes) of templated restaurant-site-builder platforms.
 * Matched against the hostname of the candidate's `website`. A restaurant already
 * locked into one of these is a weaker Zorgo-website fit, though POS/kiosk may still
 * apply — this filter still rejects the whole candidate per the ticket's scope.
 */
const TEMPLATE_SITE_DOMAINS: readonly string[] = [
	"owner.com",
	"bentobox.com",
	"toasttab.com",
	"chownow.com",
	"slicelife.com",
	"squareup.com",
	"wix.com",
	"weebly.com",
	"clover.com",
];

// ---------------------------------------------------------------------------
// Already-fresh staleness window
// ---------------------------------------------------------------------------

// TODO: wire to block staleness once ZOR-358 lands. Placeholder: treat a lead
// researched within the last 90 days as fresh. Replace this constant + the
// isWithinStalenessWindow check below with the real block-staleness helper
// (calendar- or criteria-stale) once it exists — search for `isBlockStale` first.
const FRESHNESS_WINDOW_DAYS = 90;

function isWithinStalenessWindow(researchedAt: string, now: Date): boolean {
	const researchedDate = new Date(researchedAt);
	if (Number.isNaN(researchedDate.getTime())) return false;
	return differenceInCalendarDays(now, researchedDate) < FRESHNESS_WINDOW_DAYS;
}

// ---------------------------------------------------------------------------
// Classifier
// ---------------------------------------------------------------------------

function matchesChain(name: string): boolean {
	const lower = name.toLowerCase();
	return KNOWN_CHAINS.some((chain) => lower.includes(chain));
}

function isCoffeeShop(types: readonly string[] | undefined): boolean {
	if (!types) return false;
	return types.some((type) => COFFEE_SHOP_TYPES.includes(type));
}

function isClosed(status: NearbySearchCandidate["business_status"]): boolean {
	return status === "CLOSED_TEMPORARILY" || status === "CLOSED_PERMANENTLY";
}

function matchesTemplateSiteDomain(website: string): boolean {
	let hostname: string;
	try {
		hostname = new URL(website).hostname.toLowerCase();
	} catch {
		// Not a parseable URL (e.g. missing protocol) — try a best-effort fallback.
		hostname = website.toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
	}
	return TEMPLATE_SITE_DOMAINS.some(
		(domain) => hostname === domain || hostname.endsWith(`.${domain}`),
	);
}

/**
 * Classifies a single Nearby Search candidate as a survivor or a reject, with a
 * named reason and category. Pure and synchronous — see `ExistingLeadInfo` above
 * for why the `leads` lookup is a param rather than a live Supabase call.
 */
export function classifyCandidate(input: ClassifyCandidateInput): ClassificationResult {
	const { place, website, existingLead, now = new Date() } = input;

	if (isClosed(place.business_status)) {
		return {
			verdict: "reject",
			category: "closed_business",
			reason: `Google Places reports business_status "${place.business_status}"`,
		};
	}

	if (matchesChain(place.name)) {
		return {
			verdict: "reject",
			category: "chain",
			reason: `Name matches known chain list ("${place.name}")`,
		};
	}

	if (isCoffeeShop(place.types)) {
		return {
			verdict: "reject",
			category: "coffee_shop",
			reason: `Places types include a coffee-specific type (${place.types?.join(", ")})`,
		};
	}

	if (existingLead && existingLead.pipeline_stage && existingLead.pipeline_stage !== "new") {
		return {
			verdict: "reject",
			category: "already_contacted",
			reason: `Existing lead pipeline_stage is "${existingLead.pipeline_stage}"`,
		};
	}

	if (existingLead?.researched_at && isWithinStalenessWindow(existingLead.researched_at, now)) {
		return {
			verdict: "reject",
			category: "already_fresh",
			reason: `Existing lead was researched on ${existingLead.researched_at}, within the ${FRESHNESS_WINDOW_DAYS}-day placeholder freshness window`,
		};
	}

	if (website && matchesTemplateSiteDomain(website)) {
		return {
			verdict: "reject",
			category: "template_site_operator",
			reason: `website "${website}" matches a known template-site-builder domain`,
		};
	}

	return { verdict: "survivor" };
}

// ---------------------------------------------------------------------------
// Supabase lookup helper (caller-side; kept separate from the pure classifier)
// ---------------------------------------------------------------------------

/**
 * Fetches the existing `leads` row (if any) for a single `place_id`. Exposed for
 * convenience/one-off use; callers scanning a whole block should prefer a single
 * batched `.in("place_id", [...])` query and pass rows into `classifyCandidate`
 * directly rather than calling this once per restaurant.
 */
export async function fetchExistingLeadByPlaceId(
	supabase: SupabaseClient,
	placeId: string,
): Promise<ExistingLeadInfo | null> {
	const { data, error } = await supabase
		.from("leads")
		.select("pipeline_stage, researched_at")
		.eq("place_id", placeId)
		.maybeSingle();

	if (error || !data) return null;
	return data as ExistingLeadInfo;
}
