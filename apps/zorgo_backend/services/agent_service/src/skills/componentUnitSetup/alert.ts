import type { AlertPage, TriggerResult } from "@zorgo/universal";

interface SkillItem {
	locationComponentId: number;
	componentName: string;
	locationId: number;
}

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const data = triggerResult.skillData as { mode: string; items: SkillItem[] };
	if (!data?.items?.length) return null;

	const item = data.items[0];

	return {
		pageId: "packaging-input",
		title: `How does ${item.componentName} arrive?`,
		body: `Tell us how ${item.componentName} is typically delivered to your location — for example "case of 24", "5 lb box", or "12-pack". This helps us show stock in units you actually use.`,
		options: [
			{
				label: "Packaging description",
				value: "",
				inputType: "text" as const,
			},
			{
				label: "Skip — keep using grams",
				value: "skip",
				inputType: "select" as const,
			},
		],
	};
}
