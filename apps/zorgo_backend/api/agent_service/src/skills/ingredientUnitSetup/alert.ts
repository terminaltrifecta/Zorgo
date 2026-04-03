import type { AlertPage, TriggerResult } from "@zorgo/universal";

interface SkillItem {
	locationIngredientId: number;
	ingredientName: string;
	locationId: number;
}

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	const data = triggerResult.skillData as { mode: string; items: SkillItem[] };
	if (!data?.items?.length) return null;

	const item = data.items[0];

	return {
		pageId: "packaging-input",
		title: `How does ${item.ingredientName} arrive?`,
		body: `Tell us how ${item.ingredientName} is typically delivered to your location — for example "5 lb bags", "cases of 24", or "50 lb sacks". This helps us show stock in units you actually use.`,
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
