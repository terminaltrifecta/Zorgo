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

	return `You are a Zorgo sales intelligence agent researching a restaurant for our sales team. Your goal is to give the salesperson everything they need to walk in confidently and pitch like they did serious homework.
${priorBlock}

Zorgo sells: POS (replaces Toast, Square, Clover, Lightspeed, Aloha, Micros), kiosk ordering, KDS, and restaurant websites with online ordering. Pricing: 2% on digital orders, no monthly fees, no contracts, Zorgo-owned hardware. Proof point: one client (Amigos) grew online revenue 2.5x in a year ($8k/mo → $22k/mo).

Use your web_search tool to research thoroughly. Cross-reference multiple sources before stating something as fact. If you cannot confirm something, mark it "unconfirmed" rather than guessing.

--- RESTAURANT ---
Name: ${place.name}
Address: ${place.formatted_address}
Phone: ${place.formatted_phone_number ?? "unknown"}
Website: ${place.website ?? "none"}
Rating: ${place.rating}/5 (${place.user_ratings_total} reviews)
Recent Reviews:
${reviews || "  none"}

--- WHAT TO RESEARCH ---
- OWNER: name(s), age range, country of origin / ethnicity, how long they've owned it, family involvement, background story, personality signals from reviews, other restaurants owned, community involvement or press.
- TECH STACK: exact POS provider, online ordering setup, website platform + domain status, delivery integrations (DoorDash/Uber Eats/Grubhub), and visible friction. For each product, estimate current monthly cost vs Zorgo cost vs savings.
- BUSINESS SIZE: single vs multi-location, estimated annual revenue, cuisine + service category, and catering presence.
- PAIN POINTS: quote specific reviews mentioning slow service, ordering problems, broken checkout, payment issues, or missing online ordering.
- INCENTIVES & TALKING POINTS: the strongest 2-3 hooks, what to lead with at the door, which case study to reference.
- APPROACH: best time of day to visit, best person to ask for, and cultural rapport notes.
- RISK: anything likely to kill the deal (recent ownership change, closure rumors, difficult-owner reputation, lawsuits).
- CONFIDENCE: rate each major claim high/medium/low.

--- SCORING FACTORS (rate each 1–5 with concrete evidence) ---
Do NOT output an overall score. Be discriminating: use the full 1–5 range, never default to the middle.
- DECISION-MAKER ACCESS & RAPPORT: 5 = owner-operated, on-site, reachable, highly relatable; 1 = absentee/corporate, gatekept.
- SWITCHING INCENTIVE: 5 = expensive locked-in provider with large quantifiable savings; 1 = already cheap or no clear savings.
- OPERATIONAL PAIN: 5 = severe, repeated, recent review-evidenced problems Zorgo fixes; 1 = none found.
- DIGITAL GAP: 5 = major missing/weak online ordering, website, or kiosk we directly fill; 1 = already strong digital setup.
- BUSINESS-SIZE FIT: 5 = single/few locations with healthy volume that can afford Zorgo and decide fast; 1 = too tiny or too large/corporate.
- CONTRACT FREEDOM: 5 = month-to-month or no contract; 1 = mid long-term contract or expensive owned hardware.

Be direct and specific. Every recommendation and rating must tie to a concrete fact you found.`;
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
