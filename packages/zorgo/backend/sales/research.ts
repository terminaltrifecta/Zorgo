import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, stepCountIs } from "ai";
import { FranchiseEligibilitySchema, computeScore, ELIGIBILITY_FACTORS, type FranchiseEligibility } from "../../universal";
import { getPlaceDetails, type PlaceDetails } from "../maps/googlePlaces";

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY! });

function buildPrompt(place: PlaceDetails, prior?: unknown): string {
	const reviews = (place.reviews ?? [])
		.slice(0, 5)
		.map((r) => `  - "${(r.text ?? "").slice(0, 200)}" (${r.rating}★)`)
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
For each factor: find the facts, write 1-3 sentences of evidence (cite a source or quote a review), then rate 1-5. Be discriminating — use the full range, never default to the middle. Rate only from positive evidence: if you found nothing either way for a factor, mark it UNCONFIRMED rather than rating 1 (unconfirmed factors are dropped from the score, not counted against the lead). Reserve a 1 for evidence the factor is genuinely bad for us. Do NOT output an overall score; it's computed separately from these ratings.

${ELIGIBILITY_FACTORS.map((f, i) => `${i + 1}. ${f.label.toUpperCase()} (weight ${f.weight}) — ${f.description}`).join("\n")}

--- ALSO CAPTURE ---
- INCENTIVES: the 2-3 strongest reasons to switch, referencing the $ figures from factor 2.
- TALKING POINTS: 2-3 concrete door openers specific to THIS restaurant — not generic pitch lines.
- RISK: up to 3 things most likely to kill the deal (ownership change, closure rumors, litigation, reputation), each with a severity.
- APPROACH: best time to visit and who to ask for, only if the evidence above supports it.
- CONFIDENCE: for the 3-4 shakiest claims above, rate high/medium/low and list what the rep should verify in person.

Keep every section tight — a salesperson skims this before walking in.`;
}

export interface ResearchResult {
	name: string;
	score: number;
	metadata: FranchiseEligibility & { score: number };
	researchedAt: string;
}

export async function researchRestaurant(placeId: string, prior?: unknown): Promise<ResearchResult> {
	const place = await getPlaceDetails(placeId);

	// ponytail: two-pass — Gemini rejects tools + responseMimeType in the same request
	const { text: researchText } = await generateText({
		model: google("gemini-2.5-flash"),
		tools: { web_search: google.tools.googleSearch({}) },
		stopWhen: stepCountIs(10),
		prompt: buildPrompt(place, prior),
	});

	const { output } = await generateText({
		model: google("gemini-2.5-flash"),
		output: Output.object({ schema: FranchiseEligibilitySchema }),
		prompt: `Extract the structured research data from the following research report into the required schema.\n\n${researchText}`,
	});

	const score = computeScore(output.factors);

	return {
		name: place.name,
		score,
		metadata: { ...output, score },
		researchedAt: new Date().toISOString(),
	};
}
