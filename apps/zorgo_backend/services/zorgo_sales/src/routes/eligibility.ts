import { Router } from "express";
import z from "zod";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { FranchiseEligibilitySchema, computeScore } from "@zorgo/universal/utils/salesUtils";
import { generateText, Output, stepCountIs } from "ai";
import { getPlaceDetails } from "../../utils/places";
import { buildPrompt } from "../../utils/eligibility";
import { supabase } from "../../lib/clients";

const google = createGoogleGenerativeAI({
	apiKey: process.env.GEMINI_API_KEY!,
});

export const FranchiseEligibilityRequestSchema = z.object({
	place_id: z.string(),
});

export const eligibilityRouter = Router();

eligibilityRouter.post("/", async (req, res) => {
	const parsed = FranchiseEligibilityRequestSchema.safeParse(req.body);

	if (!parsed.success) {
		res.status(400).json({ error: parsed.error });
		return;
	}

	try {
		const place = await getPlaceDetails(parsed.data.place_id);

		console.log("[ELIGIBILITY] Starting research for", place.name);

		const { output } = await generateText({
			model: google("gemini-3-flash-preview"),
			tools: { web_search: google.tools.googleSearch({}) },
			output: Output.object({ schema: FranchiseEligibilitySchema }),
			stopWhen: stepCountIs(10),
			prompt: buildPrompt(place),
		});

		console.log("[ELIGIBILITY] Research and structuring complete:", output);

		const score = computeScore(output.factors);
		const record = { ...output, score };

		const { data: row } = await supabase
			.schema("acquisition")
			.from("franchise_eligibility_queries")
			.insert({
				// The restaurant/franchise name belongs here; the owner's name lives in
				// metadata.owner.name. (Previously this stored the owner, leaving the
				// restaurant name with nowhere to render from on reload.)
				franchise_name: place.name,
				eligibility: score,
				metadata: record,
			})
			.select("id")
			.single();

		res.json({ id: row?.id, ...record });
	} catch (err: any) {
		const status = err?.statusCode ?? err?.lastError?.statusCode ?? 500;
		const isQuota = status === 429;
		console.error("[ELIGIBILITY] Failed:", err?.message ?? err);
		res.status(isQuota ? 429 : 500).json({
			error: isQuota
				? "Gemini API quota exceeded — check the API key's plan and billing."
				: err?.message ?? "Failed to assess restaurant",
		});
	}
});
