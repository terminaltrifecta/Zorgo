import { differenceInCalendarDays } from "date-fns";
import { z } from "zod";
import { Platforms } from "../interfaces";

// ─── Base Tip ─────────────────────────────────────────────────────────────────
export const BaseTipSchema = z.object({
	title: z.string(),
	body: z.string(),
	value: z.number().min(1).max(100).nullish().describe(
		"Importance score 1–100. 100 = critical, must-know. Only generate tips you'd rate 60 or above."
	),
});
export type BaseTip = z.infer<typeof BaseTipSchema>;

// ─── Section tip extensions ───────────────────────────────────────────────────
export const IncentiveSchema = BaseTipSchema.extend({
	estimated_savings: z.string().optional().describe(
		"Quantified saving switching to Zorgo, e.g. '$200/mo' or '~$2,400/yr'. Omit if unknown."
	),
});
export type Incentive = z.infer<typeof IncentiveSchema>;

export const RiskSchema = BaseTipSchema.extend({
	severity: z.enum(["low", "medium", "high"]).describe(
		"How likely this risk is to kill the deal."
	),
});
export type Risk = z.infer<typeof RiskSchema>;

// ─── Confidence ───────────────────────────────────────────────────────────────
export const ConfidenceClaimSchema = z.object({
	claim: z.string().describe(
		"The specific claim being rated, e.g. 'Owner identity', 'POS provider', 'Annual revenue'."
	),
	level: z.enum(["high", "medium", "low"]).describe(
		"high = confirmed by multiple sources, medium = single source, low = inference/guess."
	),
});
export type ConfidenceClaim = z.infer<typeof ConfidenceClaimSchema>;

// ─── Scoring factors (objective rubric) ───────────────────────────────────────
// The final 0–100 score is computed deterministically from these factor ratings
// (see computeScore) rather than emitted holistically by the model — a single
// gestalt score clusters tightly and doesn't discriminate between leads.
export const EligibilityFactorSchema = z.object({
	rating: z.number().int().min(1).max(5).describe(
		"1 = worst case for this factor, 5 = best case. Higher always means easier to convert. Be discriminating and use the full range — do not default to the middle. Rate 1 when you have no supporting evidence."
	),
	evidence: z.string().describe(
		"1-2 sentences citing the specific fact(s) justifying this rating — quote a review or name a source. No concrete evidence means rate it low."
	),
});
export type EligibilityFactor = z.infer<typeof EligibilityFactorSchema>;

// Single source of truth for factor keys, display labels, and weights. Weights
// sum to 100. Drives both computeScore and the UI breakdown.
export const ELIGIBILITY_FACTORS = [
	{ key: "decision_maker",      label: "Decision-Maker Access & Rapport", weight: 25 },
	{ key: "switching_incentive", label: "Switching Incentive",             weight: 20 },
	{ key: "operational_pain",    label: "Operational Pain",                weight: 20 },
	{ key: "digital_gap",         label: "Digital Gap",                     weight: 15 },
	{ key: "business_fit",        label: "Business-Size Fit",               weight: 10 },
	{ key: "contract_freedom",    label: "Contract Freedom",                weight: 10 },
] as const;
export type EligibilityFactorKey = (typeof ELIGIBILITY_FACTORS)[number]["key"];

export const EligibilityFactorsSchema = z.object({
	decision_maker: EligibilityFactorSchema.describe(
		"DECISION-MAKER ACCESS & RAPPORT: can we reach the real decision-maker, AND how well can our team personally connect with and win them over? 5 = owner-operated, on-site, reachable, and highly relatable to us (shared background, founder-to-founder, cultural common ground we can authentically lean into); 1 = absentee/corporate, gatekept, or someone we'd struggle to build rapport with."
	),
	switching_incentive: EligibilityFactorSchema.describe(
		"SWITCHING INCENTIVE: how much money/pain does moving to Zorgo save? 5 = expensive locked-in provider with large quantifiable savings; 1 = already cheap or no clear savings."
	),
	operational_pain: EligibilityFactorSchema.describe(
		"OPERATIONAL PAIN: review-evidenced problems Zorgo fixes (slow service, order errors, broken checkout, payment issues). 5 = severe, repeated, recent; 1 = none found."
	),
	digital_gap: EligibilityFactorSchema.describe(
		"DIGITAL GAP: missing or weak online ordering, website, or kiosk that Zorgo directly fills. 5 = major visible gap; 1 = already strong digital setup."
	),
	business_fit: EligibilityFactorSchema.describe(
		"BUSINESS-SIZE FIT: is revenue/scale in our sweet spot? 5 = single or few locations with healthy volume that can afford Zorgo and decide quickly; 1 = too tiny to afford or too large/corporate."
	),
	contract_freedom: EligibilityFactorSchema.describe(
		"CONTRACT FREEDOM: freedom from existing lock-in. 5 = month-to-month or no contract; 1 = mid long-term contract or expensive owned hardware."
	),
}).describe(
	"Objective 1–5 ratings for each conversion factor, each with evidence. The final 0–100 score is computed from these — do NOT output an overall score."
);
export type EligibilityFactors = z.infer<typeof EligibilityFactorsSchema>;

// ─── Tech Product ─────────────────────────────────────────────────────────────
export const TechProductSchema = z.object({
	provider: z.string().describe(
		"Current provider name, e.g. 'Toast', 'Square', 'Shopify'. Use 'unknown' if unclear."
	),
	monthly_cost: z.string().describe(
		"Estimated monthly cost at current provider, e.g. '~$400/mo'."
	),
	zorgo_cost: z.string().describe(
		"Estimated monthly cost with Zorgo for equivalent functionality."
	),
	monthly_savings: z.string().describe(
		"Net monthly savings switching to Zorgo. Omit if costs are unknown."
	),
	tips: z.array(BaseTipSchema).max(3).describe(
		"Up to 3 product-specific facts: contract details, lock-in risks, missing features, etc."
	),
});
export type TechProduct = z.infer<typeof TechProductSchema>;

// ─── Root Schema ──────────────────────────────────────────────────────────────
export const FranchiseEligibilitySchema = z.object({
	factors: EligibilityFactorsSchema,

	owner: z.object({
		name: z.string().optional(),
		phone: z.string().optional(),
		email: z.string().optional(),
		intel: z.array(BaseTipSchema).max(3).optional().describe(
			"Up to 3 evidence-backed facts about the owner relevant to the sale (tenure, family involvement, other locations owned, community/press ties). Omit anything guessed rather than sourced."
		),
	}),

	tech: z.object({
		pos: TechProductSchema.optional(),
		kiosk: TechProductSchema.optional(),
		website: TechProductSchema.optional(),
		other: z.array(TechProductSchema.extend({
			label: z.string().describe("Name of this technology, e.g. 'Online Ordering', 'Loyalty Program'."),
		})).optional().describe(
			"Any other tech this restaurant uses beyond POS, kiosk, and website."
		),
	}),

	incentives: z.array(IncentiveSchema).min(1).max(3).describe(
		"The 2-3 strongest reasons to switch to Zorgo, ranked highest-value first. Reference specific $ figures from the tech section where available."
	),

	talking_points: z.array(BaseTipSchema).min(1).max(3).describe(
		"2-3 concrete door openers specific to this restaurant (not generic pitch language). Highest value = lead with this."
	),

	risk: z.array(RiskSchema).max(3).describe(
		"Up to 3 factors most likely to kill the deal. Prepare an objection response for each."
	),

	business_size: z.object({
		scope: z.string().optional().describe(
			"Single vs multi-location, with count if known, e.g. 'Single location' or '4 locations across Metro Detroit'."
		),
		estimated_revenue: z.string().optional().describe(
			"Estimated annual revenue if findable, e.g. '~$1.2M/yr'. Use review volume × average ticket as a proxy and mark unconfirmed when estimated."
		),
		cuisine: z.string().optional().describe(
			"Cuisine type and service category, e.g. 'Mexican, fast-casual' or 'Italian, full-service'."
		),
		catering: z.string().optional().describe(
			"Catering presence and whether it appears to be a major revenue stream."
		),
	}).optional().describe("Business size and scale intel."),

	pain_points: z.array(BaseTipSchema).max(3).optional().describe(
		"Up to 3 pieces of specific friction quoted directly from reviews (slow service, ordering problems, broken checkout, payment issues, missing online ordering)."
	),

	approach: z.object({
		best_time: z.string().optional().describe(
			"Best time of day to visit based on hours/rush patterns."
		),
		ask_for: z.string().optional().describe(
			"Best person to ask for at the door (owner or manager name)."
		),
		cultural_notes: z.array(BaseTipSchema).max(2).optional().describe(
			"Up to 2 rapport notes tied to the owner's background, ONLY if directly evidenced (e.g. a stated country of origin, a language used on their own site/socials, family-run so address both spouses). Never guess ethnicity or personality from a name or photo alone."
		),
	}).optional().describe("How to approach this restaurant in person."),

	confidence: z.object({
		claims: z.array(ConfidenceClaimSchema).max(4).optional().describe(
			"Confidence rating for the 3-4 shakiest major claims above (e.g. owner identity, tech stack, revenue estimate) — skip claims you're already highly confident in."
		),
		verify_in_person: z.array(z.string()).max(3).optional().describe(
			"Up to 3 specific things the salesperson should confirm on-site."
		),
	}).optional().describe("How much to trust this report and what to double-check."),
});
// The model emits everything except the score; computeScore derives it from the
// factors. The stored/displayed record carries the computed score.
export type FranchiseEligibility = z.infer<typeof FranchiseEligibilitySchema> & {
	score: number;
};

// ─── Score computation ────────────────────────────────────────────────────────
// Deterministic weighted blend of the factor ratings → 0–100. Each rating (1–5)
// is normalized to 0–1 ((rating−1)/4) so a factor at its worst contributes 0 and
// at its best contributes its full weight. Weights sum to 100, so the result is
// already on a 0–100 scale.
export function computeScore(factors: EligibilityFactors): number {
	const total = ELIGIBILITY_FACTORS.reduce(
		(sum, f) => sum + ((factors[f.key].rating - 1) / 4) * f.weight,
		0,
	);
	return Math.round(total);
}

// ─── Lead lifecycle ───────────────────────────────────────────────────────────
// Pipeline stage — mirrors the DB CHECK constraint on public.leads.pipeline_stage.
export const PIPELINE_STAGES = ['new', 'contacted', 'demoing', 'won', 'lost'] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

// Flat lead record — matches the public.leads table row.
export type Lead = {
	id: string;
	place_id: string;
	name: string;
	address: string;
	pipeline_stage: PipelineStage;
	assigned_rep: string | null;
	run_status: 'queued' | 'processing' | 'completed' | 'failed' | null;
	score: number | null;
	metadata: FranchiseEligibility | null;
	researched_at: string | null;
	created_at: string;
	// Sales-v3 map/block-research fields — see docs/sales/CONTEXT.md.
	lat: number | null;
	lng: number | null;
	block_id: string | null;
	batch_id: string;
	franchise_id: number | null;
};

// ─── Sales-v3 blocks ────────────────────────────────────────────────────────
// Lifecycle of a queued block's own research run — mirrors the DB CHECK
// constraint on public.sales_blocks.status once ZOR-362 adds one. Distinct from
// BlockDisplayStatus below, which also folds in "no row yet" and staleness.
export const BLOCK_STATUSES = ["queued", "researching", "researched"] as const;
export type BlockStatus = (typeof BLOCK_STATUSES)[number];

// A fixed ~0.28 sq mi H3 (resolution 8) hex, queued for restaurant research.
// `id` is the H3 cell string itself — no surrogate key, see ADR-0001. Matches
// the public.sales_blocks table row.
export type SalesBlock = {
	id: string;
	status: BlockStatus | null;
	researched_at: string | null;
	filter_version: number | null;
	batch_id: string;
};

// Current version of the reject-filter logic (apps/zorgo_backend/services/agent_service/
// src/skills/blockResearch/filterCriteria.ts, ZOR-355). Bump this whenever that filter's
// logic changes so previously-scanned blocks are recognized as criteria-stale and
// eligible for re-research under the new rules.
export const REJECT_FILTER_VERSION = 1;

// A block (or an individual lead's prior research) is calendar-stale once it's old
// enough that new restaurants may have opened / the picture may have changed (ADR:
// aging rules). Independent of criteria-staleness — a block can be both, one, or
// neither. Shared with filterCriteria.ts's per-lead "already-fresh" check so both
// use the same threshold.
export const CALENDAR_STALE_DAYS = 90;

// Fixed H3 resolution for sales blocks (ADR-0001) — ~0.28 sq mi hexagons. A block's
// `id` is the H3 cell string at this resolution.
export const H3_RESOLUTION = 8;

// Rough per-restaurant cost of a full AI eligibility research run (eligibilityResearch
// skill), used only for the preview screen's live cost estimate (selected/survivor
// count × this constant) — not a billing-accurate figure.
// ponytail: hardcoded estimate, tune against real Gemini spend once batches have run.
export const COST_PER_RESTAURANT_RESEARCH = 0.05;

export type BlockStaleReason = "calendar" | "criteria";
export type BlockStaleness = { stale: boolean; reasons: BlockStaleReason[] };

/** Pure staleness check for a sales block — no DB access. */
export function isBlockStale(block: Pick<SalesBlock, "researched_at" | "filter_version">): BlockStaleness {
	const reasons: BlockStaleReason[] = [];

	if (!block.researched_at || differenceInCalendarDays(new Date(), new Date(block.researched_at)) > CALENDAR_STALE_DAYS) {
		reasons.push("calendar");
	}
	if (block.filter_version == null || block.filter_version < REJECT_FILTER_VERSION) {
		reasons.push("criteria");
	}

	return { stale: reasons.length > 0, reasons };
}

// ─── Block display status ─────────────────────────────────────────────────────
export const BLOCK_DISPLAY_STATUSES = ["unresearched", "queued", "researching", "researched", "overdue"] as const;
export type BlockDisplayStatus = (typeof BLOCK_DISPLAY_STATUSES)[number];

export function getBlockDisplayStatus(block: SalesBlock | null | undefined): BlockDisplayStatus {
	if (!block) return "unresearched";
	if (block.status === "queued") return "queued";
	if (block.status === "researching") return "researching";
	return isBlockStale(block).stale ? "overdue" : "researched";
}

export const BLOCK_DISPLAY_STATUS_COLORS: Record<BlockDisplayStatus, string> = {
	unresearched: "#475569",
	queued: "#60a5fa",
	researching: "#f59e0b",
	researched: "#4ade80",
	overdue: "#f87171",
};

// ─── Display Section (unified UI rendering surface) ───────────────────────────
export type DisplaySection = {
	id: string;
	title: string;
	variant: "contact" | "tech" | "tips";
	items: BaseTip[];
};

// ─── Utilities ────────────────────────────────────────────────────────────────
const PLATFORM_LABELS: Record<Exclude<Platforms, Platforms.KitchenDisplay>, string> = {
	[Platforms.Pos]:     "POS System",
	[Platforms.Kiosk]:   "Kiosk",
	[Platforms.Website]: "Website",
};

function techProductToItems(product: TechProduct): BaseTip[] {
	const fields: [string, string | undefined][] = [
		["Provider",        product.provider],
		["Current Cost",    product.monthly_cost],
		["Zorgo Cost",      product.zorgo_cost],
		["Monthly Savings", product.monthly_savings],
	];
	return [
		...fields
			.filter(([, v]) => v !== undefined)
			.map(([title, body]) => ({ title, body: body!, value: null })),
		...(product.tips ?? []),
	];
}

export function scoreToLabel(score: number): string {
	if (score >= 85) return "Low Hanging Fruit";
	if (score >= 65) return "Strong Opportunity";
	if (score >= 45) return "Worth the Effort";
	if (score >= 25) return "Long Shot";
	return "Hard Pass";
}

/** 0–100 value → red→green hue. Used inline for scores and tip sentiment in the sales UI. */
export function valueToColor(value: number): string {
	return `hsl(${value * 1.2}deg, 75%, 55%)`;
}

export function toDisplaySections(eligibility: FranchiseEligibility): DisplaySection[] {
	const sections: DisplaySection[] = [];

	// Score breakdown — the objective factor ratings that produced the score.
	// Guarded for legacy records assessed before factors existed.
	if (eligibility.factors) {
		const items: BaseTip[] = ELIGIBILITY_FACTORS.map((f) => {
			const factor = eligibility.factors[f.key];
			return {
				title: `${f.label} (${factor.rating}/5)`,
				body: factor.evidence,
				value: Math.round(((factor.rating - 1) / 4) * 100),
			};
		});
		sections.push({ id: "score_breakdown", title: "Score Breakdown", variant: "tips", items });
	}

	// Owner — contact fields as null-value facts, intel tips with AI scores
	const ownerItems: BaseTip[] = [
		...([ ["Name", eligibility.owner.name], ["Phone", eligibility.owner.phone], ["Email", eligibility.owner.email] ] as [string, string | undefined][])
			.filter(([, v]) => v)
			.map(([title, body]) => ({ title, body: body!, value: null })),
		...(eligibility.owner.intel ?? []),
	];
	if (ownerItems.length > 0)
		sections.push({ id: "owner", title: "Owner", variant: "contact", items: ownerItems });

	// Business size — facts about scope, revenue, cuisine, catering
	if (eligibility.business_size) {
		const bs = eligibility.business_size;
		const items: BaseTip[] = ([ ["Scope", bs.scope], ["Est. Revenue", bs.estimated_revenue], ["Cuisine", bs.cuisine], ["Catering", bs.catering] ] as [string, string | undefined][])
			.filter(([, v]) => v)
			.map(([title, body]) => ({ title, body: body!, value: null }));
		if (items.length > 0)
			sections.push({ id: "business_size", title: "Business Size", variant: "contact", items });
	}

	// Tech — Platforms enum drives known products, then catch-all
	for (const platform of Object.values(Platforms)) {
		const product = eligibility.tech[platform];
		if (product) sections.push({
			id: platform,
			title: PLATFORM_LABELS[platform],
			variant: "tech",
			items: techProductToItems(product),
		});
	}
	for (const item of eligibility.tech.other ?? []) {
		sections.push({
			id: `tech_${item.label.toLowerCase().replace(/\s+/g, "_")}`,
			title: item.label,
			variant: "tech",
			items: techProductToItems(item),
		});
	}

	// Pain points pulled from reviews
	if (eligibility.pain_points?.length)
		sections.push({ id: "pain_points", title: "Pain Points", variant: "tips", items: eligibility.pain_points });

	// Tips
	const tipSections: [string, string, BaseTip[]][] = [
		["incentives",     "Incentives",     eligibility.incentives],
		["talking_points", "Talking Points", eligibility.talking_points],
		["risk",           "Risk Flags",     eligibility.risk],
	];
	for (const [id, title, items] of tipSections) {
		if (items.length > 0) sections.push({ id, title, variant: "tips", items });
	}

	// Approach — door strategy facts plus cultural rapport tips
	if (eligibility.approach) {
		const ap = eligibility.approach;
		const items: BaseTip[] = [
			...([ ["Best Time", ap.best_time], ["Ask For", ap.ask_for] ] as [string, string | undefined][])
				.filter(([, v]) => v)
				.map(([title, body]) => ({ title, body: body!, value: null })),
			...(ap.cultural_notes ?? []),
		];
		if (items.length > 0)
			sections.push({ id: "approach", title: "Approach", variant: "tips", items });
	}

	// Confidence — per-claim ratings and things to verify on-site
	if (eligibility.confidence) {
		const cf = eligibility.confidence;
		const items: BaseTip[] = [
			...(cf.claims ?? []).map((c) => ({ title: c.claim, body: c.level.toUpperCase(), value: null })),
			...(cf.verify_in_person ?? []).map((v) => ({ title: "Verify on-site", body: v, value: null })),
		];
		if (items.length > 0)
			sections.push({ id: "confidence", title: "Confidence", variant: "contact", items });
	}

	return sections;
}

