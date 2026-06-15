import type { AlertPage, TriggerResult } from "@zorgo/universal";

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const d = triggerResult.skillData as {
		orderId: number;
		sentTo?: string;
		reason?: string;
	};

	if (d.reason === "no_notification_email") {
		return {
			pageId: "config-missing",
			title: "Catering Brief: Email Not Configured",
			body: `A catering order (#CAT-${d.orderId}) came in but no notification email is set for this franchise. Configure notification_email in the skill settings.`,
			options: [{ label: "Got it", value: "dismiss", inputType: "select" }],
		};
	}

	if (d.reason) {
		return {
			pageId: "send-failed",
			title: "Catering Brief: Delivery Failed",
			body: `Failed to send the catering brief for order #CAT-${d.orderId}. Reason: ${d.reason}. Check server logs for details.`,
			options: [{ label: "Got it", value: "dismiss", inputType: "select" }],
		};
	}

	// info: email sent successfully — no alert needed in the dashboard
	return null;
}
