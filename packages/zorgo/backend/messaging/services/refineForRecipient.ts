import { generateText, Output } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import type { CustomerBehaviorTraits } from "./behaviorTraits";
import type { StrategyDefinition } from "../strategies/types";

const MODEL_ID = process.env.GEMINI_MARKETER_MODEL ?? "gemini-2.5-flash";
const PROMPT_VERSION = "marketer-refine-v1";

const RefinementSchema = z.object({
	text: z.string().min(1).max(160),
});

export type RecipientRefinement = {
	text: string;
	model: string;
	promptVersion: string;
};

export async function refineForRecipient(input: {
	baseText: string;
	franchiseName: string;
	traits: CustomerBehaviorTraits;
	strategy: StrategyDefinition;
}): Promise<RecipientRefinement | null> {
	try {
		const { output } = await generateText({
			model: google(MODEL_ID),
			output: Output.object({ schema: RefinementSchema }),
			system: `You personalize one marketing SMS for "${input.franchiseName}". Keep it under 130 characters. Never add a link or "reply STOP" - those are appended automatically.`,
			prompt: [
				`Strategy: ${input.strategy.id} - ${input.strategy.description}.`,
				`Customer: ${input.traits.orderCount} past orders, AOV $${(input.traits.avgOrderValueCents / 100).toFixed(2)}.`,
				"Rewrite this to feel personal:",
				input.baseText,
			].join("\n"),
			temperature: 0.85,
		});

		const text = output.text.trim().replace(/^"|"$/g, "");
		return text
			? { text, model: MODEL_ID, promptVersion: PROMPT_VERSION }
			: null;
	} catch (err) {
		console.warn("[REFINE_FOR_RECIPIENT] failed:", err);
		return null;
	}
}
