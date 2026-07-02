import { Router } from "express";
import z from "zod";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { FranchiseEligibilitySchema, computeScore, LEAD_STATUSES } from "@zorgo/universal/utils/salesUtils";
import { generateText, Output, stepCountIs } from "ai";
import { getPlaceDetails } from "../../utils/places";
import { getDriveSecondsFromHQ } from "../../utils/distance";
import { buildPrompt } from "../../utils/eligibility";
import { supabase } from "../../lib/clients";

const TABLE = "franchise_eligibility_queries";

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
		const place_id = parsed.data.place_id;
		const place = await getPlaceDetails(place_id);

		// Look up any prior assessment so we refine instead of starting over, and so
		// we update that row in place (no duplicate) and preserve its lifecycle.
		const { data: existing } = await supabase
			.schema("acquisition")
			.from(TABLE)
			.select("id, status, meeting_at, metadata")
			.eq("place_id", place_id)
			.maybeSingle();

		console.log(
			`[ELIGIBILITY] ${existing ? "Re-assessing" : "Starting research for"}`,
			place.name,
		);

		const { output } = await generateText({
			model: google("gemini-3-flash-preview"),
			tools: { web_search: google.tools.googleSearch({}) },
			output: Output.object({ schema: FranchiseEligibilitySchema }),
			stopWhen: stepCountIs(10),
			prompt: buildPrompt(place, existing?.metadata ?? undefined),
		});

		console.log("[ELIGIBILITY] Research and structuring complete:", output);

		const score = computeScore(output.factors);
		const record = { ...output, score };

		const loc = place.geometry?.location;
		const drive_seconds = loc
			? (await getDriveSecondsFromHQ([{ lat: loc.lat, lng: loc.lng }]))[0]
			: null;

		// franchise_name holds the restaurant name; the owner lives in metadata.owner.name.
		const fields = { place_id, franchise_name: place.name, eligibility: score, metadata: record, drive_seconds };

		const { data: row } = existing
			? await supabase
					.schema("acquisition")
					.from(TABLE)
					.update(fields) // status + meeting_at intentionally untouched
					.eq("id", existing.id)
					.select("id, status, meeting_at, drive_seconds")
					.single()
			: await supabase
					.schema("acquisition")
					.from(TABLE)
					.insert(fields) // status defaults to 'researched'
					.select("id, status, meeting_at, drive_seconds")
					.single();

		res.json({ id: row?.id, status: row?.status, meeting_at: row?.meeting_at, drive_seconds: row?.drive_seconds, ...record });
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

// ─── Lead lifecycle update ────────────────────────────────────────────────────
const StatusUpdateSchema = z.object({
	status: z.enum(LEAD_STATUSES).optional(),
	meeting_at: z.string().nullable().optional(), // ISO string; Postgres parses it
});

eligibilityRouter.patch("/:id", async (req, res) => {
	const id = Number(req.params.id);
	const parsed = StatusUpdateSchema.safeParse(req.body);
	if (!Number.isFinite(id) || !parsed.success) {
		res.status(400).json({ error: parsed.success ? "invalid id" : parsed.error });
		return;
	}

	const { data, error } = await supabase
		.schema("acquisition")
		.from(TABLE)
		.update(parsed.data)
		.eq("id", id)
		.select("id, status, meeting_at")
		.single();

	if (error) {
		res.status(500).json({ error: error.message });
		return;
	}
	res.json(data);
});
