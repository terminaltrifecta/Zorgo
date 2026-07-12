import type { AlertPage, TriggerResult } from "@zorgo/universal";
import type { SkillDefinition } from "./types";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";

export async function dispatchAlert(
	skill: SkillDefinition,
	triggerResult: TriggerResult,
	alertPage: AlertPage,
	userId?: string,
): Promise<{ id: string }> {
	const { data: alert, error: insertError } = await supabase
		.from("agent_alerts")
		.insert({
			franchise_id: triggerResult.franchiseId,
			location_id: triggerResult.locationId ?? null,
			skill_id: skill.skillId,
			channel: skill.channel,
			severity: triggerResult.severity,
			alert_page: alertPage,
			skill_data: triggerResult.skillData,
			status: "pending",
			...(userId ? { user_id: userId } : {}),
		})
		.select()
		.single();

	if (insertError || !alert) {
		console.error("[ALERT_MANAGER] Failed to insert alert:", insertError);
		throw insertError ?? new Error("Insert returned no data");
	}

	const alertsCh = supabase.channel(`agent-alerts:${triggerResult.franchiseId}`);
	const franchiseSendResult = await alertsCh.httpSend("new-alert", alert);
	console.log(`[ALERT_MANAGER] httpSend agent-alerts:${triggerResult.franchiseId} →`, franchiseSendResult);
	supabase.removeChannel(alertsCh);

	if (userId) {
		const userCh = supabase.channel(`agent-user:${userId}`);
		const userSendResult = await userCh.httpSend("new-alert", alert);
		console.log(`[ALERT_MANAGER] httpSend agent-user:${userId} →`, userSendResult);
		supabase.removeChannel(userCh);
	}

	trackServerInteraction(
		supabase,
		"agent_alert_dispatched",
		"agent_service",
		{
			alertId: alert.id,
			skillId: skill.skillId,
			channel: skill.channel,
			locationId: triggerResult.locationId ?? null,
			alertPage,
		},
		{ franchise_id: String(triggerResult.franchiseId) },
	);

	console.log(
		`[ALERT_MANAGER] Dispatched alert ${alert.id} for skill "${skill.skillId}" (franchise ${triggerResult.franchiseId})`,
	);

	return { id: alert.id };
}
