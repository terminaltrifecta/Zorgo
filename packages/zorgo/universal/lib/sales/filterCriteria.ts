import { differenceInCalendarDays } from "date-fns";
import { CALENDAR_STALE_DAYS } from "./salesUtils";

// Reject filter (ZOR-355) — cheap local classification for block-batch preview,
// run against every candidate a Nearby Search block scan turns up before any
// paid AI research (eligibilityResearch) is spent on it. Deliberately a rigid,
// explicit rule list rather than an LLM classification — this runs against every
// Nearby Search candidate before any paid research, so it needs to be free and
// instant, not another AI call.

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

/** Subset of a Google Places Nearby Search result this filter reads. */
export interface NearbySearchCandidate {
	place_id: string;
	name: string;
	types?: string[];
	business_status?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY";
}

export interface ExistingLeadInfo {
	pipeline_stage: string | null;
	researched_at: string | null;
}

export interface ClassifyCandidateInput {
	place: NearbySearchCandidate;
	website?: string | null;
	existingLead?: ExistingLeadInfo | null;
	now?: Date;
}

const KNOWN_CHAINS: readonly string[] = [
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
	"subway",
	"jimmy john's",
	"jimmy johns",
	"jersey mike's",
	"jersey mikes",
	"firehouse subs",
	"potbelly",
	"domino's",
	"dominos",
	"pizza hut",
	"papa john's",
	"papa johns",
	"little caesars",
	"papa murphy's",
	"papa murphys",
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
	"starbucks",
	"dunkin",
	"tim hortons",
	"krispy kreme",
	"peet's coffee",
	"peets coffee",
];

const COFFEE_SHOP_TYPES: readonly string[] = ["cafe", "coffee_shop"];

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

function isWithinStalenessWindow(researchedAt: string, now: Date): boolean {
	const researchedDate = new Date(researchedAt);
	if (Number.isNaN(researchedDate.getTime())) return false;
	return differenceInCalendarDays(now, researchedDate) < CALENDAR_STALE_DAYS;
}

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
		hostname = website.toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
	}
	return TEMPLATE_SITE_DOMAINS.some(
		(domain) => hostname === domain || hostname.endsWith(`.${domain}`),
	);
}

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
			reason: `Existing lead was researched on ${existingLead.researched_at}, within the ${CALENDAR_STALE_DAYS}-day freshness window`,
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
