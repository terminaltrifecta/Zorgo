import { Router } from "express";
import { requireTrustedUser } from "../middleware";
import z from "zod";
import { anthropic } from "@ai-sdk/anthropic";
import { FranchiseEligibilitySchema } from "@zorgo/universal/utils/salesUtils";
import { generateText, Output, stepCountIs } from "ai";
import { getPlaceDetails } from "../../utils/places";
import { buildPrompt } from "../../utils/eligibility";
import { supabase } from "../../lib/clients";

export const FranchiseEligibilityRequestSchema = z.object({
	place_id: z.string(),
});

export const eligibilityRouter = Router();

eligibilityRouter.post("/", requireTrustedUser, async (req, res) => {
	const parsed = FranchiseEligibilityRequestSchema.safeParse(req.body);

	if (!parsed.success) {
		res.status(400).json({ error: parsed.error });
		return;
	}

	const place = await getPlaceDetails(parsed.data.place_id);

	const { output } = await generateText({
		model: anthropic("claude-opus-4-7"),
		output: Output.object({
			schema: FranchiseEligibilitySchema,
		}),
		tools: { web_search: anthropic.tools.webSearch_20250305({ maxUses: 8 }) },
		stopWhen: stepCountIs(13),
		prompt: buildPrompt(place),
	});

	await supabase.schema('acquisition').from('franchise_eligibility_queries').insert({
		franchise_name: output.owner?.name ?? place.name,
		eligibility: output.score,
		metadata: output,
	})

	res.json(output);
});
