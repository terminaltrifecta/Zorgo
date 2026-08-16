import type { AlertPage, TriggerResult } from "@zorgo/universal";

const dismiss = [{ label: "Got it", value: "dismiss", inputType: "select" as const }];

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const d = triggerResult.skillData as {
		orderId: number;
		eventName: string;
		errors: string[];
		staffRecipients?: number;
	};

	if (d.errors?.length) {
		return {
			pageId: "delivery-failed",
			title: "Order Notification Failed",
			body: `Could not deliver notifications for order #${d.orderId} (${d.eventName}): ${d.errors.join("; ")}`,
			options: dismiss,
		};
	}

	if (d.staffRecipients === 0) {
		return {
			pageId: "no-recipients",
			title: "No One Is Subscribed To Catering Alerts",
			body: `Order #${d.orderId} came in but nobody at that location is set up to hear about it. Add recipients in catering settings, or have staff subscribe in their notification preferences.`,
			options: dismiss,
		};
	}

	return null;
}
