import type { AlertPage, TriggerResult } from "@zorgo/universal";

const dismiss = [{ label: "Got it", value: "dismiss", inputType: "select" as const }];

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const d = triggerResult.skillData as {
		orderId: number;
		eventName: string;
		errors: string[];
	};

	if (!d.errors?.length) return null;

	return {
		pageId: "mirror-failed",
		title: "POS Integration Sync Failed",
		body: `Could not sync order #${d.orderId} (${d.eventName}) to the connected POS integration: ${d.errors.join("; ")}`,
		options: dismiss,
	};
}
