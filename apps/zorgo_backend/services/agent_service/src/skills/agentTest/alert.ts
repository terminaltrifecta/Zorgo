import type { AlertPage, TriggerResult } from "@zorgo/universal";

export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	
	const locationLine =
		triggerResult.locationId !== undefined
			? ` Location: ${triggerResult.locationId}.`
			: "";

	return {
		pageId: "agent-test",
		title: "Zorgo Agent Test",
		body: `This is a test alert for the new Zorgo Agent service.${locationLine} Wanna learn more? You can dismiss this alert by clicking the 'Dismiss' button.`,
		options: [
			{
				label: "Dismiss",
				value: "dismiss",
				inputType: "select",
			},
			{
				label: "Learn more " + triggerResult.franchiseId + "?",
				value: "learn-more",
				inputType: "select",
				next: {
					pageId: "learn-more",
					title: "Zorgo Agent Test Learn More",
					body: "You can easily program new skills and alerts for your business! Just hit up your local Zorgo representative.",
					options: [
						{
							label: "Gotcha!",
							value: "affirmative",
							inputType: "select",
						},
					],
				},
			},
		],
	};
}
