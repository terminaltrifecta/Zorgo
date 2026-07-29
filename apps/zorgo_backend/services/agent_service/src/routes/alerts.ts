import { Router, type Request } from "express";
import { AlertResponsePathSchema } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import { requireAccessExpress } from "@zorgo/backend/gatewayAuth";
import { skills } from "../engine/registry";
import { executeAction } from "../engine/actionExecutor";

const router = Router();

/**
 * Alerts carry a franchise; reading or acting on one requires belonging to it.
 * respond/dismiss still check by hand because their franchise comes from the
 * alert row they already fetch — routing that through requireAccessExpress
 * would fetch it twice. They convert with the other resource-lookup routes.
 */
const inFranchise = (req: Request, franchiseId: number) =>
	req.auth?.franchiseIds.includes(franchiseId) ?? false;

const franchiseFromQuery = (req: Request) => {
	const franchiseId = Number(req.query.franchiseId);
	return Number.isInteger(franchiseId) ? franchiseId : null;
};

router.get("/registry", (req, res) => {
	const registry = Array.from(skills.values()).map((skill) => ({
		id: skill.skillId,
		name: skill.skillName,
		description: skill.description,
		channel: skill.channel,
	}));
	res.json(registry);
});

router.get("/:id", requireAccessExpress({ franchiseOf: franchiseFromQuery }), async (req, res) => {
	const franchiseId = Number(req.query.franchiseId);

	const locationId = req.query.locationId
		? Number(req.query.locationId)
		: undefined;
	const channel = req.query.channel as string | undefined;

	let query = supabase
		.from("agent_alerts")
		.select("*")
		.eq("franchise_id", franchiseId)
		.in("status", ["pending", "seen"])
		.order("created_at", { ascending: false });

	if (locationId) {
		query = query.or(`location_id.eq.${locationId},location_id.is.null`);
	}

	if (channel) {
		query = query.or(`channel.eq.${channel},channel.eq.both`);
	}

	const { data, error } = await query;

	if (error) {
		console.error("[ALERTS] Failed to fetch alerts:", error);
		res.status(500).json({ error: "Failed to fetch alerts" });
		return;
	}

	res.json({ alerts: data });
});

router.post("/:id/respond", async (req, res) => {
	const { id } = req.params;
	const { responsePath } = req.body;

	const parseResult = AlertResponsePathSchema.safeParse(responsePath);
	if (!parseResult.success) {
		res.status(400).json({
			error: "Invalid responsePath",
			issues: parseResult.error.issues,
		});
		return;
	}

	const { data: alert, error: fetchError } = await supabase
		.from("agent_alerts")
		.select("*")
		.eq("id", id)
		.single();

	if (fetchError || !alert) {
		res.status(404).json({ error: "Alert not found" });
		return;
	}

	if (!inFranchise(req, alert.franchise_id)) {
		res.status(403).json({ error: "Forbidden" });
		return;
	}

	if (alert.status === "responded") {
		res.status(409).json({ error: "Alert already responded to" });
		return;
	}

	const skill = skills.get(alert.skill_id);
	if (!skill) {
		res.status(500).json({ error: `Skill "${alert.skill_id}" not found in registry` });
		return;
	}

	const { error: updateError } = await supabase
		.from("agent_alerts")
		.update({ status: "responded" })
		.eq("id", id);

	if (updateError) {
		console.error("[ALERTS] Failed to update alert status:", updateError);
		res.status(500).json({ error: "Failed to update alert" });
		return;
	}

	trackServerInteraction(
		supabase,
		"agent_alert_responded",
		"agent_service",
		{
			alertId: id,
			skillId: alert.skill_id,
			locationId: alert.location_id ?? null,
			responsePath: parseResult.data,
		},
		{ franchise_id: String(alert.franchise_id) },
	);

	if (skill.handleResponse) {
		const { data: configRow } = await supabase
			.from("agent_skill_config")
			.select("config")
			.eq("franchise_id", alert.franchise_id)
			.eq("skill_id", alert.skill_id)
			.maybeSingle();

		const triggerResult = {
			franchiseId: alert.franchise_id,
			locationId: alert.location_id ?? undefined,
			severity: alert.severity as "info" | "warning" | "critical",
			skillData: (alert.skill_data as Record<string, unknown>) ?? {},
		};

		try {
			await executeAction(
				skill,
				id,
				parseResult.data,
				triggerResult,
				configRow?.config ?? {},
			);
		} catch (err) {
			console.error("[ALERTS] Action execution failed:", err);
			res.status(500).json({ error: "Action execution failed" });
			return;
		}
	}

	res.json({ success: true, alertId: id, status: "responded" });
});

router.post("/:id/dismiss", async (req, res) => {
	const { id } = req.params;
	const { reason } = req.body ?? {};

	const { data: alert, error: fetchError } = await supabase
		.from("agent_alerts")
		.select("franchise_id, skill_id, status")
		.eq("id", id)
		.single();

	if (fetchError || !alert) {
		res.status(404).json({ error: "Alert not found" });
		return;
	}

	if (!inFranchise(req, alert.franchise_id)) {
		res.status(403).json({ error: "Forbidden" });
		return;
	}

	if (alert.status === "dismissed" || alert.status === "responded") {
		res.status(409).json({ error: `Alert already ${alert.status}` });
		return;
	}

	const { error: updateError } = await supabase
		.from("agent_alerts")
		.update({ status: "dismissed" })
		.eq("id", id);

	if (updateError) {
		console.error("[ALERTS] Failed to dismiss alert:", updateError);
		res.status(500).json({ error: "Failed to dismiss alert" });
		return;
	}

	trackServerInteraction(
		supabase,
		"agent_alert_dismissed",
		"agent_service",
		{
			alertId: id,
			skillId: alert.skill_id,
			reason: reason ?? undefined,
		},
		{ franchise_id: String(alert.franchise_id) },
	);

	res.json({ success: true, alertId: id, status: "dismissed" });
});

export default router;
