import type { SupabaseClient } from "@supabase/supabase-js";
import type { AlertPage, AgentAlertChannel, AgentAlertSeverity } from "@zorgo/universal";

export interface DashboardAlertPayload {
	userId: string;
	skillId: string;
	franchiseId?: number | null;
	locationId?: number | null;
	alertPage: AlertPage;
	severity?: AgentAlertSeverity;
	skillData?: Record<string, unknown>;
	channel: AgentAlertChannel;
}

export async function dispatchDashboardAlert(
	supabase: SupabaseClient,
	payload: DashboardAlertPayload,
): Promise<{ id: string }> {
	const { userId, skillId, franchiseId, locationId, alertPage, severity, skillData, channel } = payload;

	const { data: alert, error: insertError } = await supabase
		.from("agent_alerts")
		.insert({
			franchise_id: franchiseId ?? null,
			location_id: locationId ?? null,
			skill_id: skillId,
			channel,
			severity: severity ?? "info",
			alert_page: alertPage,
			skill_data: skillData ?? {},
			status: "pending",
			user_id: userId,
		})
		.select()
		.single();

	if (insertError || !alert) {
		console.error("[dispatchDashboardAlert] insert failed:", insertError);
		throw insertError ?? new Error("Insert returned no data");
	}

	if (franchiseId != null) {
		const franchiseCh = supabase.channel(`agent-alerts:${franchiseId}`);
		await franchiseCh.httpSend("new-alert", alert);
		supabase.removeChannel(franchiseCh);
	}

	const userCh = supabase.channel(`agent-user:${userId}`);
	await userCh.httpSend("new-alert", alert);
	supabase.removeChannel(userCh);

	return { id: alert.id };
}
