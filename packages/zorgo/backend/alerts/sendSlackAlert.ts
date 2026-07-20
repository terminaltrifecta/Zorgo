export interface SlackAlertPayload {
	userId: string;
	text: string;
}

// ponytail: single shared webhook, no per-user routing (no Slack user-id mapping
// exists yet). userId is accepted for schema symmetry with the dashboard channel
// and to leave room for DM routing later; unused for now.
export async function sendSlackAlert(payload: SlackAlertPayload): Promise<void> {
	const webhookUrl = process.env.SALES_ALERTS_SLACK_WEBHOOK_URL;
	if (!webhookUrl) {
		console.warn("[sendSlackAlert] SALES_ALERTS_SLACK_WEBHOOK_URL not set, skipping");
		return;
	}

	const res = await fetch(webhookUrl, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ text: payload.text }),
	});

	if (!res.ok) {
		console.error("[sendSlackAlert] webhook failed:", res.status, await res.text().catch(() => ""));
	}
}
