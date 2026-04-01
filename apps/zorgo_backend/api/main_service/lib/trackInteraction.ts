import type { SupabaseClient } from "@supabase/supabase-js";
import {
	interactionEvents,
	type Interaction,
	type InteractionEventName,
} from "@zorgo/universal";

type ServerInteractionIdentity = {
	anonymous_id?: string | null;
	customer_id?: string | null;
	franchise_id?: string | null;
	location_id?: string | number | null;
};

export function trackServerInteraction(
	supabase: SupabaseClient,
	eventName: InteractionEventName,
	projectId: string,
	content: Record<string, unknown>,
	identity?: ServerInteractionIdentity,
) {
	const schema = interactionEvents[eventName];
	if (!schema) {
		console.error(
			`[trackServerInteraction] Invalid event name: "${eventName}"`,
		);
		return;
	}

	const result = schema.safeParse(content);
	if (!result.success) {
		console.error(
			`[trackServerInteraction] Invalid content for "${eventName}":`,
			result.error.issues,
		);
		return;
	}

	const interaction: Interaction = {
		event_name: eventName,
		timestamp: new Date().toISOString(),
		project_id: projectId,
		session_id: "server",
		properties: {
			metadata: {},
			content: result.data,
		},
		...(identity?.anonymous_id ? { anonymous_id: identity.anonymous_id } : {}),
		...(identity?.customer_id ? { customer_id: identity.customer_id } : {}),
		...(identity?.franchise_id ? { franchise_id: identity.franchise_id } : {}),
		...(identity?.location_id != null ? { location_id: identity.location_id } : {}),
	};

	void supabase
		.from("interactions")
		.insert(interaction)
		.then(({ error }) => {
			if (error) {
				console.error(
					`[trackServerInteraction] Failed to insert "${eventName}":`,
					error.message,
				);
			}
		});
}
