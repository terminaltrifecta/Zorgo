import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, stepCountIs } from "ai";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { FranchiseEligibilitySchema, computeScore } from "@zorgo/universal/utils/salesUtils";
import type { AlertPage, TriggerResult } from "@zorgo/universal";
import type { SkillDefinition, SkillTriggerContext } from "../../engine/types";
import { EligibilityCompletionEmail } from "../../emails/EligibilityCompletion";

const PLACES_API = "https://maps.googleapis.com/maps/api/place";

async function getPlaceDetails(placeId: string) {
	const params = new URLSearchParams({
		place_id: placeId,
		fields: "name,formatted_address,formatted_phone_number,website,rating,user_ratings_total,reviews,types,price_level,geometry/location",
		key: process.env.GOOGLE_PLACES_API_KEY!,
	});
	const res = await fetch(`${PLACES_API}/details/json?${params}`);
	const data = await res.json();
	if (!data.result) {
		throw new Error(`Google Places failed (${data.status ?? "no status"})${data.error_message ? `: ${data.error_message}` : ""}`);
	}
	return data.result;
}

function buildPrompt(place: any, prior?: unknown): string {
	const reviews = (place.reviews ?? [])
		.slice(0, 5)
		.map((r: any) => `  - "${(r.text ?? "").slice(0, 200)}" (${r.rating}★)`)
		.join("\n");

	const priorBlock = prior
		? `\n--- PRIOR RESEARCH ---\nRefine and correct the findings below rather than starting from scratch.\n${JSON.stringify(prior, null, 2)}\n`
		: "";

	return `You are a Zorgo sales intelligence agent researching a restaurant for our sales team. Your goal is a lean, evidence-backed brief the salesperson can act on — not a broad profile.
${priorBlock}

Zorgo sells: POS (replaces Toast, Square, Clover, Lightspeed, Aloha, Micros), kiosk ordering, KDS, and restaurant websites with online ordering. Pricing: 2% on digital orders, no monthly fees, no contracts, Zorgo-owned hardware. Proof point: one client (Amigos) grew online revenue 2.5x in a year ($8k/mo → $22k/mo).

Use web_search to verify facts from primary sources (the restaurant's own site/socials, review platforms, local news, business listings) — cross-reference before stating anything as fact. Write "unconfirmed" instead of guessing. Do not pad with generic sales language or speculation; every sentence you write must be traceable to a specific fact you found. If a search turns up nothing for a factor, say so briefly and move on — do not stretch weak signal into a paragraph.

--- RESTAURANT ---
Name: ${place.name}
Address: ${place.formatted_address}
Phone: ${place.formatted_phone_number ?? "unknown"}
Website: ${place.website ?? "none"}
Rating: ${place.rating}/5 (${place.user_ratings_total} reviews)
Recent Reviews:
${reviews || "  none"}

--- RESEARCH & SCORE EACH FACTOR ---
For each factor: find the facts, write 1-3 sentences of evidence (cite a source or quote a review), then rate 1-5. Be discriminating — use the full range, never default to the middle, and rate 1 when you find no supporting evidence. Do NOT output an overall score; it's computed separately from these ratings.

1. DECISION-MAKER ACCESS & RAPPORT (weight 25) — owner name(s), on-site vs absentee/corporate, how reachable they are, tenure, family involvement, other locations owned. Only mention background/cultural rapport angles (shared language, founder story, community ties) if you find them explicitly stated by the restaurant itself (bio, interview, socials) — never infer ethnicity, age, or personality from a name or review tone. 5 = owner-operated, on-site, reachable, genuine rapport angle found; 1 = absentee/corporate, gatekept.
2. SWITCHING INCENTIVE (weight 20) — exact current POS/online-ordering/website provider, contract terms, delivery integrations (DoorDash/Uber Eats/Grubhub). Estimate current monthly cost vs Zorgo's 2%-no-fee model and quantify the $ savings. 5 = expensive locked-in provider with large quantifiable savings; 1 = already cheap or no clear savings.
3. OPERATIONAL PAIN (weight 20) — quote up to 3 reviews describing slow service, order errors, broken checkout/payments, or missing online ordering. 5 = severe, repeated, recent; 1 = none found.
4. DIGITAL GAP (weight 15) — state of online ordering, website, and kiosk/self-serve. 5 = major gap Zorgo directly fills; 1 = already strong digital setup.
5. BUSINESS-SIZE FIT (weight 10) — single vs multi-location (with count if known), estimated annual revenue (review volume × avg ticket as a proxy, marked unconfirmed), cuisine + service category, catering presence. 5 = single/few locations, healthy volume, can decide fast; 1 = too tiny to afford or too large/corporate.
6. CONTRACT FREEDOM (weight 10) — contract length/lock-in and hardware ownership. 5 = month-to-month or no contract; 1 = mid/long-term contract or expensive owned hardware.

--- ALSO CAPTURE ---
- INCENTIVES: the 2-3 strongest reasons to switch, referencing the $ figures from factor 2.
- TALKING POINTS: 2-3 concrete door openers specific to THIS restaurant — not generic pitch lines.
- RISK: up to 3 things most likely to kill the deal (ownership change, closure rumors, litigation, reputation), each with a severity.
- APPROACH: best time to visit and who to ask for, only if the evidence above supports it.
- CONFIDENCE: for the 3-4 shakiest claims above, rate high/medium/low and list what the rep should verify in person.

Keep every section tight — a salesperson skims this before walking in.`;
}

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY! });
const resend = new Resend(process.env.RESEND_API_KEY);

const eligibilityResearch: SkillDefinition = {
	skillId: "eligibility-research",
	skillName: "Eligibility Research",
	description: "Researches a restaurant lead for franchise eligibility using Gemini + web search.",
	version: 1,
	channel: "dev_portal",
	trigger: { request: true },

	async onTrigger(context: SkillTriggerContext) {
		if (context.invokedBy.type !== "request") return [];

		const { payload, userId } = context.invokedBy;
		const leadId = payload.leadId as string;
		const place_id = payload.place_id as string;

		const place = await getPlaceDetails(place_id);

		const { data: existingLead } = await context.supabase
			.from("leads")
			.select("metadata")
			.eq("id", leadId)
			.single();

		console.log(`[ELIGIBILITY] ${existingLead?.metadata ? "Re-assessing" : "Starting research for"} ${place.name}`);

		// ponytail: two-pass — Gemini rejects tools + responseMimeType in the same request
		const { text: researchText } = await generateText({
			model: google("gemini-2.5-flash"),
			tools: { web_search: google.tools.googleSearch({}) },
			stopWhen: stepCountIs(10),
			prompt: buildPrompt(place, existingLead?.metadata ?? undefined),
		});

		const { output } = await generateText({
			model: google("gemini-2.5-flash"),
			output: Output.object({ schema: FranchiseEligibilitySchema }),
			prompt: `Extract the structured research data from the following research report into the required schema.\n\n${researchText}`,
		});

		const score = computeScore(output.factors);
		const metadata = { ...output, score };
		const researched_at = new Date().toISOString();

		await context.supabase
			.from("leads")
			.update({ run_status: "completed", score, metadata, researched_at })
			.eq("id", leadId);

		console.log(`[ELIGIBILITY] Research complete for ${place.name} — score: ${score}`);

		void (async () => {
			await new Promise((r) => setTimeout(r, 20_000));
			const { data: alert } = await context.supabase
				.from("agent_alerts")
				.select("status")
				.eq("skill_id", "eligibility-research")
				.eq("user_id", userId)
				.contains("skill_data", { leadId })
				.order("created_at", { ascending: false })
				.limit(1)
				.maybeSingle();
			if (!alert || alert.status !== "pending") return;

			const portalUrl = process.env.PORTAL_URL;
			if (!portalUrl || !resend) return;
			const { data: userData } = await context.supabase.auth.admin.getUserById(userId);
			if (!userData?.user?.email) return;
			const html = await render(EligibilityCompletionEmail({ name: place.name, score, leadId, portalUrl }));
			await resend.emails.send({
				from: "Zorgo Agent <agent@zorgotech.com>",
				to: userData.user.email,
				subject: `Research complete: ${place.name} (score ${score})`,
				html,
			}).catch((err) => console.error("[ELIGIBILITY] Email send failed:", err));
		})();

		return [{
			severity: "info" as const,
			skillData: { leadId, name: place.name, score, metadata, researched_at, run_status: "completed" },
		}];
	},

	buildAlert(triggerResult: TriggerResult): AlertPage | null {
		const { name, score, leadId } = triggerResult.skillData as { name: string; score: number; leadId: string };
		return {
			pageId: "eligibility-result",
			title: `Research complete: ${name}`,
			body: `Score: ${score}/100. View the full report in the Sales portal.`,
			options: [],
		};
	},
};

export default eligibilityResearch;
