import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AlertPageSchema, AgentAlertSeveritySchema, type AgentAlertChannel } from "../../universal";
import { dispatchDashboardAlert } from "./dispatchDashboardAlert";
import { sendSlackAlert } from "./sendSlackAlert";

interface ChannelDef<TPayload> {
	schema: z.ZodType<TPayload>;
	send: (supabase: SupabaseClient, channel: AgentAlertChannel, payload: TPayload) => Promise<void>;
}

function channel<T>(schema: z.ZodType<T>, send: ChannelDef<T>["send"]): ChannelDef<T> {
	return { schema, send };
}

const DashboardPayloadSchema = z.object({
	userId: z.string(),
	skillId: z.string(),
	franchiseId: z.number().nullable().optional(),
	locationId: z.number().nullable().optional(),
	alertPage: AlertPageSchema,
	severity: AgentAlertSeveritySchema.optional(),
	skillData: z.record(z.string(), z.unknown()).optional(),
});

const dashboardChannel = channel(DashboardPayloadSchema, async (supabase, channel, payload) => {
	await dispatchDashboardAlert(supabase, { ...payload, channel });
});

const SlackPayloadSchema = z.object({
	userId: z.string(),
	text: z.string(),
});

const slackChannel = channel(SlackPayloadSchema, async (_supabase, _channel, payload) => {
	await sendSlackAlert(payload);
});

// tech/pos/both/dev_portal share one implementation (the audience is baked into the
// row's `channel` column, not a different send mechanism); slack is the one channel
// with a genuinely different delivery path. See docs/notifications/CONTEXT.md.
export const AlertChannels = {
	tech: dashboardChannel,
	pos: dashboardChannel,
	both: dashboardChannel,
	dev_portal: dashboardChannel,
	slack: slackChannel,
} satisfies Record<AgentAlertChannel, ChannelDef<any>>;

export async function sendAlert<C extends keyof typeof AlertChannels>(
	supabase: SupabaseClient,
	channel: C,
	payload: z.infer<(typeof AlertChannels)[C]["schema"]>,
): Promise<void> {
	// Indexing AlertChannels with a generic key doesn't let TS correlate schema
	// and send across the two lookups below — externally-typed call site is
	// sound (payload is checked against the right schema per `channel`), so
	// this cast just gets past TS's internal limitation, not a real type hole.
	const def = AlertChannels[channel] as ChannelDef<unknown>;
	const parsed = def.schema.parse(payload);
	await def.send(supabase, channel, parsed);
}
