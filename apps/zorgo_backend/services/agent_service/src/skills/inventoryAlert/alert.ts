import type { AlertPage, TriggerResult } from "@zorgo/universal";

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const d = triggerResult.skillData as {
		referenceName: string;
		currentStock: number;
		comfortableLevel: number | null;
		threshold: number;
		confidenceLow: boolean;
	};

	const stockLine = `Current stock: ${Math.round(d.currentStock)}g.`;
	const comfortLine = d.comfortableLevel !== null
		? ` Comfortable level: ${Math.round(d.comfortableLevel)}g.`
		: "";

	const confidenceNote = d.confidenceLow
		? " We don't have many corrections for this item yet, so our tracking may be off. A quick stock check would really help improve accuracy."
		: "";

	const body = `${d.referenceName} is running low. ${stockLine}${comfortLine}${confidenceNote}`;

	return {
		pageId: "low-stock",
		title: `Low Stock: ${d.referenceName}`,
		body,
		options: [
			{
				label: "Got it",
				value: "dismiss",
				inputType: "select",
			},
			{
				label: "Update actual stock",
				value: "correct",
				inputType: "select",
				next: {
					pageId: "correction",
					title: `Stock Correction: ${d.referenceName}`,
					body: `How much ${d.referenceName} do you actually have right now (in grams)?`,
					options: [
						{
							label: "Current amount (grams)",
							value: "",
							inputType: "number",
						},
					],
				},
			},
		],
	};
}
