import { createHmac } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { skills } from "../engine/registry";
import { requestQueue } from "../lib/bullmq";

const router = Router();

const GATEWAY_SECRET = process.env.GATEWAY_SECRET!;

function parseAuthContext(
	req: import("express").Request,
): { userId: string } | null {
	const ctx = req.headers["x-zorgo-auth-context"] as string | undefined;
	const sig = req.headers["x-zorgo-auth-sig"] as string | undefined;
	if (!ctx || !sig) return null;

	const expected = createHmac("sha256", GATEWAY_SECRET)
		.update(ctx)
		.digest("hex");
	if (sig !== expected) return null;

	try {
		const parsed = JSON.parse(Buffer.from(ctx, "base64").toString("utf8"));
		if (!parsed.userId) return null;
		return { userId: parsed.userId };
	} catch {
		return null;
	}
}

const invokeBodySchema = z.object({
	place_id: z.string(),
	name: z.string(),
	address: z.string(),
});

router.post("/:skillId", async (req, res) => {
	const auth = parseAuthContext(req);
	if (!auth) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}

	const { skillId } = req.params;
	const skill = skills.get(skillId);
	if (!skill || !skill.trigger.request) {
		res.status(404).json({ error: "Skill not found or not request-invokable" });
		return;
	}

	const parsed = invokeBodySchema.safeParse(req.body);
	if (!parsed.success) {
		res
			.status(400)
			.json({ error: "Invalid body", issues: parsed.error.issues });
		return;
	}

	const { place_id, name, address } = parsed.data;

	const { data: lead, error } = await supabase
		.from("leads")
		.upsert(
			{ place_id, name, address, run_status: "queued" },
			{ onConflict: "place_id", ignoreDuplicates: false },
		)
		.select("id")
		.single();

	if (error || !lead) {
		console.error("[INVOKE] Lead upsert failed:", error);
		res.status(500).json({ error: "Failed to queue research" });
		return;
	}

	await requestQueue.add(skillId, {
		skillId,
		leadId: lead.id,
		payload: parsed.data,
		userId: auth.userId,
	});

	res.json({ leadId: lead.id });
});

export default router;
