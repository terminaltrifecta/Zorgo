// THIS FILE IS NOW DEPRECATED. USE @events FOLDER INSTEAD. ANTIPATTERNS HERE

import { z } from "zod";
import {
	AgentAlertChannelSchema,
	AgentAlertSeveritySchema,
	AlertPageSchema,
	AlertResponsePathSchema,
} from "./agentSchemas";
import {
	DeviceHealthCheckEventContentSchema,
	DeviceHealthSignalEventContentSchema,
} from "./deviceHealth";
import { DiagnosticContextSchema } from "./diagnosticSchemas";

// ── Shared sub-schemas ──

const UtmSchema = z.object({
	source: z.string().optional(),
	medium: z.string().optional(),
	campaign: z.string().optional(),
});

// ── Per-event content schemas ──

const SessionStartContent = z.object({
	landing_page: z.string(),
	referrer: z.string().optional(),
	utm: UtmSchema.optional(),
});

const SessionEndContent = z.object({
	duration_ms: z.number(),
	pages_visited: z.number(),
});

const PageViewContent = z.object({
	path: z.string(),
	referrer: z.string().optional(),
	utm: UtmSchema.optional(),
});

const PageExitContent = z.object({
	path: z.string(),
	duration_ms: z.number(),
});

const ShortUrlClickContent = z.object({
	slug: z.string(),
	referrer: z.string().optional(),
	run_id: z.string().uuid().optional(),
	outbound_message_id: z.string().uuid().optional(),
	strategy_id: z.string().optional(),
	strategy_variant_id: z.string().optional(),
});

// ── Marketer events ──

const MarketingMessageBaseContent = z.object({
	run_id: z.string().uuid(),
	outbound_message_id: z.string().uuid().optional(),
	strategy_id: z.string(),
	strategy_variant_id: z.string().optional(),
	channel: z.enum(["sms", "email"]),
	dry_run: z.boolean().optional(),
});

const MarketingMessageQueuedContent = MarketingMessageBaseContent.extend({
	scheduled_for: z.string().optional(),
});

const MarketingMessageSentContent = MarketingMessageBaseContent.extend({
	error: z.string().nullable().optional(),
});

const MarketingMessageFailedContent = MarketingMessageBaseContent.extend({
	error: z.string().nullable().optional(),
});

const MarketingMessageClickedContent = z.object({
	run_id: z.string().uuid().optional(),
	outbound_message_id: z.string().uuid().optional(),
	strategy_id: z.string().optional(),
	strategy_variant_id: z.string().optional(),
	slug: z.string().optional(),
});

const SystemErrorContent = z.object({
	message: z.string(),
	stack_trace: z.any().optional(),
	log_history: z.any().optional(),
	critical: z.boolean(),
});

const OrderPlacedContent = z.object({
	order_id: z.number(),
	customer_id: z.string().optional(),
	anonymous_id: z.string().optional(),
});

const OrderCompletedContent = z.object({
	order_id: z.number(),
	customer_id: z.string().optional(),
	anonymous_id: z.string().optional(),
	payment_method: z.enum(["card", "cash"]),
});

const PosTelemetryContextSchema = z
	.record(
		z.string(),
		z.union([z.string(), z.number(), z.boolean()]),
	)
	.optional();

const PosTelemetryContent = z.object({
	area: z.enum([
		"auth",
		"session",
		"realtime",
		"location",
		"orders",
		"menu",
		"device",
		"peripheral",
		"cash",
	]),
	action: z.string(),
	detail: z.string().optional(),
	context: PosTelemetryContextSchema,
}).extend({
	diagnostic_run_id: DiagnosticContextSchema.shape.diagnostic_run_id.optional(),
	diagnostic_command_id:
		DiagnosticContextSchema.shape.diagnostic_command_id.optional(),
	device_id: DiagnosticContextSchema.shape.device_id.optional(),
	command_type: DiagnosticContextSchema.shape.command_type.optional(),
});

const PosPaymentFailedContent = z.object({
	message: z.string(),
	code: z.string().nullable().optional(),
	declineCode: z.string().nullable().optional(),
	type: z.string().nullable().optional(),
	phase: z.enum([
		"create_payment_intent",
		"retrieve_payment_intent",
		"collect_payment_method",
		"confirm_payment_intent",
		"unexpected",
	]),
	orderId: z.number().optional(),
	paymentIntentId: z.string().nullable().optional(),
	readerSerialNumber: z.string().nullable().optional(),
	amountCents: z.number().nullable().optional(),
	createdAt: z.string(),
	raw: z.record(z.string(), z.unknown()).nullable().optional(),
});

// ── The single source of truth: event name -> content schema ──

// ── Auth diagnostic events ──

const AuthSessionSnapshotContent = z.object({
	has_access_token: z.boolean(),
	access_token_seconds_remaining: z.number().nullable(),
	has_refresh_token: z.boolean(),
	zustand_user_id: z.string().nullable(),
	session_user_id: z.string().nullable(),
	zustand_matches_session: z.boolean(),
	device_id: z.number().nullable(),
});

const AuthSignedOutUnexpectedContent = z.object({
	last_known_expires_at: z.number().nullable(),
	last_known_user_id: z.string().nullable(),
	has_refresh_token: z.boolean(),
	ms_since_last_refresh: z.number().nullable(),
});

const AuthTokenRefreshAttemptContent = z.object({
	result: z.enum(["success", "invalid_grant", "network_error", "timeout", "unknown"]),
	old_expires_at: z.number().nullable(),
	new_expires_at: z.number().nullable(),
	latency_ms: z.number(),
});

const AuthGuardStaleSessionContent = z.object({
	zustand_user_id: z.string().nullable(),
	session_state: z.enum(["null", "expired", "valid"]),
	expires_at_unix: z.number().nullable(),
	seconds_remaining: z.number().nullable(),
});

const RealtimeJwtMismatchContent = z.object({
	channel_status: z.string(),
	location_id: z.number(),
	access_token_expired: z.boolean(),
	access_token_exp_unix: z.number().nullable(),
});

const OrdersSilentEmptyContent = z.object({
	location_id: z.number(),
	canary_result: z.enum(["ok", "auth_error", "empty", "unknown"]),
	access_token_expired: z.boolean(),
});

export const interactionEvents = {
	session_start: SessionStartContent,
	session_end: SessionEndContent,
	page_view: PageViewContent,
	page_exit: PageExitContent,
	short_url_click: ShortUrlClickContent,
	system_error: SystemErrorContent,
	order_placed: OrderPlacedContent,
	order_completed: OrderCompletedContent,
	pos_telemetry: PosTelemetryContent,
	pos_payment_failed: PosPaymentFailedContent,

	// ── Agent events ──

	agent_trigger_fired: z.object({
		skillId: z.string(),
		franchiseId: z.number(),
		locationId: z.number().nullable().optional(),
		triggerResultCount: z.number(),
		severity: AgentAlertSeveritySchema,
		skillData: z.record(z.string(), z.unknown()),
	}),
	agent_alert_dispatched: z.object({
		alertId: z.string().uuid(),
		skillId: z.string(),
		channel: AgentAlertChannelSchema,
		locationId: z.number().nullable(),
		alertPage: AlertPageSchema,
	}),
	agent_alert_responded: z.object({
		alertId: z.string().uuid(),
		skillId: z.string(),
		locationId: z.number().nullable().optional(),
		responsePath: AlertResponsePathSchema,
	}),
	agent_alert_dismissed: z.object({
		alertId: z.string().uuid(),
		skillId: z.string(),
		reason: z.string().optional(),
	}),
	agent_action_executed: z.object({
		alertId: z.string().uuid().optional(),
		skillId: z.string(),
		actionSummary: z.string(),
		result: z.record(z.string(), z.unknown()).optional(),
	}),
	device_health_check: DeviceHealthCheckEventContentSchema,
	device_sync_signal: DeviceHealthSignalEventContentSchema,

	// ── Auth diagnostic events ──
	auth_session_snapshot: AuthSessionSnapshotContent,
	auth_signed_out_unexpected: AuthSignedOutUnexpectedContent,
	auth_token_refresh_attempt: AuthTokenRefreshAttemptContent,
	auth_guard_stale_session: AuthGuardStaleSessionContent,
	realtime_jwt_mismatch: RealtimeJwtMismatchContent,
	orders_silent_empty: OrdersSilentEmptyContent,

	// ── Marketer events ──
	marketing_message_queued: MarketingMessageQueuedContent,
	marketing_message_sent: MarketingMessageSentContent,
	marketing_message_failed: MarketingMessageFailedContent,
	marketing_message_clicked: MarketingMessageClickedContent,
} satisfies Record<string, z.ZodType>;

export type InteractionEventName = keyof typeof interactionEvents;
