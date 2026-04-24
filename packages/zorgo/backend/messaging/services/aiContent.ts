import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { createBackendSupabase } from "../../supabase";
import type { CustomerBehaviorTraits } from "../strategies/types";
import type { MarketerRunContent } from "../../../universal/messagingSchemas";
import type { ContentVariant } from "../../../universal/messagingSchemas";
import type { StrategyRenderResult } from "../strategies/types";

const supabase = createBackendSupabase("zorgo-backend-messaging-ai");

const DEFAULT_MODEL_ID = process.env.GEMINI_MARKETER_MODEL ?? "gemini-2.5-flash";
const DEFAULT_PROMPT_VERSION = "marketer-v2";

const FALLBACK_FRANCHISE_NAME = "Your favorite spot";

// ---------------------------------------------------------------
// Run-level AI: theme + fallback message pack for a whole run.
// Owns its own franchise + promo lookups and persists onto the run row.
// ---------------------------------------------------------------

const RunContentLLMSchema = z.object({
	theme: z.string().min(1).max(80),
	fallbackText: z.string().min(1).max(160),
	tone: z.string().min(1).max(20),
});

export type GenerateRunContentParams = {
	runId: string;
	franchiseId: number;
	promotionId?: number | null;
	strategyId?: string | null;
};

/**
 * Generates run-level marketing content (theme, fallback SMS body, tone) using
 * a Gemini model with Zod-validated structured output, then persists the
 * content onto the matching `personal_marketer_runs` row.
 *
 * Returns the content (or `null` if generation failed) — callers don't need
 * to do their own franchise/promo lookups or run-row updates.
 */
export async function generateRunContent(
	params: GenerateRunContentParams,
): Promise<MarketerRunContent | null> {
	const { runId, franchiseId, promotionId, strategyId } = params;

	const [franchiseName, promotionDescription] = await Promise.all([
		loadFranchiseName(franchiseId),
		promotionId ? loadPromotionDescription(promotionId) : Promise.resolve(null),
	]);

	const promotionLine = promotionDescription
		? `Featured promotion: ${promotionDescription}.`
		: "No specific promotion is being pushed.";
	const strategyLine = strategyId
		? `Overall strategy theme: ${strategyId}.`
		: "Strategy varies per customer.";

	let llmResult: z.infer<typeof RunContentLLMSchema> | null = null;
	let modelUsed: string | null = null;

	try {
		const { object } = await generateObject({
			model: google(DEFAULT_MODEL_ID),
			schema: RunContentLLMSchema,
			schemaName: "MarketerRunContent",
			schemaDescription:
				"Run-level marketing content for a personal marketer SMS campaign.",
			system: `You write short, friendly marketing SMS copy for the restaurant "${franchiseName}". Never include links or opt-out text — those are appended automatically.`,
			prompt: [
				promotionLine,
				strategyLine,
				"",
				"Generate:",
				"- theme: a one-line marketing theme (max 60 chars).",
				"- fallbackText: a friendly ~130-character SMS body (no link, no opt-out).",
				'- tone: one word describing the tone (e.g. "warm", "playful").',
			].join("\n"),
			temperature: 0.8,
		});
		llmResult = object;
		modelUsed = DEFAULT_MODEL_ID;
	} catch (error) {
		console.warn("[AI_CONTENT] generateRunContent failed:", error);
	}

	if (!llmResult) return null;

	const content: MarketerRunContent = {
		theme: llmResult.theme,
		fallbackText: llmResult.fallbackText,
		tone: llmResult.tone,
		model: modelUsed ?? undefined,
		promptVersion: DEFAULT_PROMPT_VERSION,
		generatedAt: new Date().toISOString(),
	};

	const { error: updateError } = await supabase
		.from("personal_marketer_runs")
		.update({ run_content: content, updated_at: new Date().toISOString() })
		.eq("id", runId);

	if (updateError) {
		console.warn(
			`[AI_CONTENT] Failed to persist run_content for run ${runId}:`,
			updateError.message,
		);
	}

	return content;
}

// ---------------------------------------------------------------
// Recipient-level AI: rewrite a strategy template using customer history.
// ---------------------------------------------------------------

const RecipientRefinementLLMSchema = z.object({
	text: z.string().min(1).max(200),
});

export type RefineRecipientInput = {
	baseText: string;
	franchiseName: string;
	traits: CustomerBehaviorTraits;
	strategyId: string;
	theme?: string;
};

export type RecipientRefinement = {
	text: string;
	model: string;
	promptVersion: string;
};

export async function refineForRecipient(
	input: RefineRecipientInput,
): Promise<RecipientRefinement | null> {
	const { baseText, franchiseName, traits, strategyId, theme } = input;

	const traitSummary = [
		`order_count: ${traits.orderCount}`,
		traits.daysSinceLastOrder != null
			? `days_since_last_order: ${traits.daysSinceLastOrder}`
			: null,
		traits.avgDaysBetweenOrders != null
			? `avg_days_between_orders: ${traits.avgDaysBetweenOrders.toFixed(1)}`
			: null,
		`avg_order_value_cents: ${Math.round(traits.avgOrderValueCents)}`,
		`bias: ${traits.lunchVsDinnerBias}`,
	]
		.filter(Boolean)
		.join(", ");

	try {
		const { object } = await generateObject({
			model: google(DEFAULT_MODEL_ID),
			schema: RecipientRefinementLLMSchema,
			schemaName: "RecipientRefinement",
			schemaDescription:
				"A personalized rewrite of a marketing SMS, under 130 characters, no links and no opt-out text.",
			system: `You personalize one marketing SMS for "${franchiseName}". Keep it under 130 characters. Never add a link or "reply STOP" text — those are appended automatically.`,
			prompt: [
				`Strategy: ${strategyId}.${theme ? ` Theme: ${theme}.` : ""}`,
				`Customer traits: ${traitSummary}.`,
				"",
				"Rewrite this message to feel personal:",
				baseText,
			].join("\n"),
			temperature: 0.85,
		});

		const cleaned = object.text.trim().replace(/^"|"$/g, "");
		if (!cleaned) return null;

		return {
			text: cleaned,
			model: DEFAULT_MODEL_ID,
			promptVersion: DEFAULT_PROMPT_VERSION,
		};
	} catch (error) {
		console.warn("[AI_CONTENT] refineForRecipient failed:", error);
		return null;
	}
}

// ---------------------------------------------------------------
// Final body selection + ContentVariant building.
// ---------------------------------------------------------------

export type BuildMessageInputs = {
	recipientRefinement: RecipientRefinement | null;
	strategyText: string;
	runFallbackText?: string;
	genericFallback: string;
};

export type FinalMessageSource =
	| "recipient_ai"
	| "strategy_template"
	| "run_fallback"
	| "generic";

export type FinalMessageChoice = {
	text: string;
	source: FinalMessageSource;
};

/**
 * Picks the best available message body in the order:
 *   1. recipient-level AI rewrite (if non-empty)
 *   2. strategy-rendered template
 *   3. run-level cached fallback
 *   4. generic fallback
 */
export function buildMessageWithFallback(
	inputs: BuildMessageInputs,
): FinalMessageChoice {
	if (inputs.recipientRefinement?.text) {
		return { text: inputs.recipientRefinement.text, source: "recipient_ai" };
	}
	if (inputs.strategyText) {
		return { text: inputs.strategyText, source: "strategy_template" };
	}
	if (inputs.runFallbackText) {
		return { text: inputs.runFallbackText, source: "run_fallback" };
	}
	return { text: inputs.genericFallback, source: "generic" };
}

/**
 * Builds the `ContentVariant` row written to `outbound_messages.content_variant`,
 * deriving the id and source from the final message choice + the strategy result.
 *
 * Replaces the nested-ternary block previously inlined in the SMS executor.
 */
export function buildContentVariant(args: {
	finalChoice: FinalMessageChoice;
	strategyId: string;
	strategyResult: StrategyRenderResult;
	refinement: RecipientRefinement | null;
}): ContentVariant {
	const { finalChoice, strategyId, strategyResult, refinement } = args;

	switch (finalChoice.source) {
		case "recipient_ai":
			return {
				id: `${strategyId}:recipient_ai`,
				source: "recipient_ai",
				model: refinement?.model,
				promptVersion: refinement?.promptVersion,
				usedRecommendations: strategyResult.usedRecommendations ?? false,
				metadata: strategyResult.metadata,
			};
		case "run_fallback":
			return {
				id: `${strategyId}:run_fallback`,
				source: "run_ai",
				usedRecommendations: strategyResult.usedRecommendations ?? false,
				metadata: strategyResult.metadata,
			};
		case "generic":
			return {
				id: `${strategyId}:generic`,
				source: "generic",
				usedRecommendations: strategyResult.usedRecommendations ?? false,
				metadata: strategyResult.metadata,
			};
		case "strategy_template":
			return {
				id: strategyResult.variantId,
				source: "strategy_fallback",
				usedRecommendations: strategyResult.usedRecommendations ?? false,
				metadata: strategyResult.metadata,
			};
	}
}

// ---------------------------------------------------------------
// Internal DB lookups.
// ---------------------------------------------------------------

async function loadFranchiseName(franchiseId: number): Promise<string> {
	const { data } = await supabase
		.from("franchises")
		.select("name")
		.eq("franchise_id", franchiseId)
		.maybeSingle();
	return data?.name ?? FALLBACK_FRANCHISE_NAME;
}

async function loadPromotionDescription(
	promotionId: number,
): Promise<string | null> {
	const { data } = await supabase
		.from("promotions")
		.select("description, title")
		.eq("promotion_id", promotionId)
		.maybeSingle();
	return data?.description ?? data?.title ?? null;
}
