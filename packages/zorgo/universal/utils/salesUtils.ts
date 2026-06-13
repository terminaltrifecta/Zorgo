import { z } from "zod";
import { Platforms } from "../interfaces";
import { supabase } from "./supabase";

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
	tips: z.array(BaseTipSchema).describe(
		"Product-specific intel: contract details, lock-in risks, missing features, etc."
	),
});
export type TechProduct = z.infer<typeof TechProductSchema>;

// ─── Root Schema ──────────────────────────────────────────────────────────────
export const FranchiseEligibilitySchema = z.object({
	score: z.number().min(1).max(100).describe(
		"Overall sales eligibility 1–100. 1 = impossible sell, 100 = lowest-hanging fruit imaginable."
	),

	owner: z.object({
		name: z.string().optional(),
		phone: z.string().optional(),
		email: z.string().optional(),
		intel: z.array(BaseTipSchema).optional().describe(
			"Behavioral and background insights about the owner useful for the sale."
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

	incentives: z.array(IncentiveSchema).min(1).describe(
		"Compelling reasons to switch to Zorgo. Reference specific cost data from tech section where available."
	),

	talking_points: z.array(BaseTipSchema).min(1).describe(
		"Concrete openers and plays for this specific restaurant. Highest value = lead with this."
	),

	risk: z.array(RiskSchema).describe(
		"Factors likely to kill the deal. Prepare objection responses for each."
	),
});
export type FranchiseEligibility = z.infer<typeof FranchiseEligibilitySchema>;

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

export function toDisplaySections(eligibility: FranchiseEligibility): DisplaySection[] {
	const sections: DisplaySection[] = [];

	// Owner — contact fields as null-value facts, intel tips with AI scores
	const ownerItems: BaseTip[] = [
		...([ ["Name", eligibility.owner.name], ["Phone", eligibility.owner.phone], ["Email", eligibility.owner.email] ] as [string, string | undefined][])
			.filter(([, v]) => v)
			.map(([title, body]) => ({ title, body: body!, value: null })),
		...(eligibility.owner.intel ?? []),
	];
	if (ownerItems.length > 0)
		sections.push({ id: "owner", title: "Owner", variant: "contact", items: ownerItems });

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

	// Tips
	const tipSections: [string, string, BaseTip[]][] = [
		["incentives",     "Incentives",     eligibility.incentives],
		["talking_points", "Talking Points", eligibility.talking_points],
		["risk",           "Risk Flags",     eligibility.risk],
	];
	for (const [id, title, items] of tipSections) {
		if (items.length > 0) sections.push({ id, title, variant: "tips", items });
	}

	return sections;
}

// ─── Franchise Eligibility Query (DB record) ──────────────────────────────────
export type FranchiseEligibilityQuery = {
	id: number;
	created_at: string;
	franchise_name: string | null;
	eligibility: number | null;
	metadata: FranchiseEligibility | null;
};

export async function getFranchiseRequests(): Promise<FranchiseEligibilityQuery[]> {
	const { data, error } = await supabase
		.schema("acquisition")
		.from("franchise_eligibility_queries")
		.select("id, created_at, franchise_name, eligibility, metadata")
		.order("created_at", { ascending: false })
		.limit(200);
	if (error) throw error;
	return (data ?? []) as FranchiseEligibilityQuery[];
}