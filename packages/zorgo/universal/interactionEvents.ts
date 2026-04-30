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
} satisfies Record<string, z.ZodType>;

export type InteractionEventName = keyof typeof interactionEvents;
