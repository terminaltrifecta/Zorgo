import { Router } from "express";
import { EmitZorgoEventBodySchema } from "@zorgo/universal";
import { emitZorgoEvent, skills } from "../engine/registry";
import { dispatchAlert } from "../engine/alertManager";
import { supabase } from "../../lib/clients";

const router = Router();

router.use((req, res, next) => {
	const secret = req.headers["x-zorgo-internal-secret"];
	if (!process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		console.warn("[INTERNAL] ZORGO_INTERNAL_SERVICE_SECRET not configured");
		res.status(503).json({ error: "Internal routes not configured" });
		return;
	}
	if (secret !== process.env.ZORGO_INTERNAL_SERVICE_SECRET) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}
	next();
});

/**
 * Dev tool: run a skill's real `onTrigger` against current data, exactly as the
 * cron/event worker would. Only dispatches a modal if the skill's preconditions
 * are actually met by the live data.
 */
router.post("/dev/run-trigger", async (req, res) => {
	const { skillId, franchiseId, locationId } = req.body ?? {};
	const skill = typeof skillId === "string" ? skills.get(skillId) : undefined;
	if (!skill) {
		res.status(400).json({ error: `Unknown skillId: ${skillId}` });
		return;
	}
	if (typeof franchiseId !== "number") {
		res.status(400).json({ error: "franchiseId is required" });
		return;
	}
	try {
		// Invoke the skill directly with cron-mode (full-franchise scan) and
		// bypass the agent_skill_config.enabled gate that the worker enforces —
		// this is a dev tool, the franchise selection in the UI is consent enough.
		const results = await skill.onTrigger({
			supabase,
			franchiseId,
			locationId: typeof locationId === "number" ? locationId : undefined,
			skillConfig: {},
			invokedBy: { type: "cron" },
		});

		let dispatched = 0;
		for (const raw of results) {
			const triggerResult = {
				...raw,
				franchiseId,
				locationId: raw.locationId ?? (typeof locationId === "number" ? locationId : undefined),
			};
			const alertPage = skill.buildAlert(triggerResult);
			if (alertPage) {
				await dispatchAlert(skill, triggerResult, alertPage);
				dispatched++;
			}
		}
		res.json({ ok: true, evaluated: results.length, dispatched });
	} catch (err: any) {
		console.error("[INTERNAL] dev/run-trigger failed:", err);
		res.status(500).json({ error: err?.message ?? "Failed to run trigger" });
	}
});

/**
 * Dev tool: bypass `onTrigger` and force a modal by hand-building a
 * triggerResult, calling the skill's `buildAlert`, and dispatching. Used when
 * live data doesn't meet preconditions but you still want to debug the modal.
 */
router.post("/dev/force-dispatch", async (req, res) => {
	const { skillId, franchiseId, locationId, severity, skillData } = req.body ?? {};
	const skill = typeof skillId === "string" ? skills.get(skillId) : undefined;
	if (!skill) {
		res.status(400).json({ error: `Unknown skillId: ${skillId}` });
		return;
	}
	if (typeof franchiseId !== "number") {
		res.status(400).json({ error: "franchiseId is required" });
		return;
	}
	const triggerResult = {
		franchiseId,
		locationId: typeof locationId === "number" ? locationId : undefined,
		severity: (severity as "info" | "warning" | "critical") ?? "warning",
		skillData: skillData ?? {},
	};
	try {
		const alertPage = skill.buildAlert(triggerResult as any);
		if (!alertPage) {
			res.status(400).json({
				error:
					"Skill's buildAlert returned null for this payload — check skillData shape",
			});
			return;
		}
		const result = await dispatchAlert(skill, triggerResult as any, alertPage);
		res.json({ ok: true, alertId: result.id });
	} catch (err: any) {
		console.error("[INTERNAL] dev/force-dispatch failed:", err);
		res.status(500).json({ error: err?.message ?? "Failed to dispatch alert" });
	}
});

router.post("/zorgo-events", async (req, res) => {
	const parseResult = EmitZorgoEventBodySchema.safeParse(req.body);
	if (!parseResult.success) {
		res.status(400).json({
			error: "Invalid body",
			issues: parseResult.error.issues,
		});
		return;
	}

	const { eventName, franchiseId, locationId, payload } = parseResult.data;

	try {
		await emitZorgoEvent(eventName, { 
			franchiseId: Number(franchiseId), 
			locationId: locationId != null ? Number(locationId) : undefined, 
			payload: payload ?? {} 
		});
		res.json({ success: true, eventName, franchiseId, locationId });
	} catch (err: any) {
		console.error("[INTERNAL] Failed to emit zorgo event:", err);
		res.status(500).json({ error: "Failed to emit event" });
	}
});

export default router;
