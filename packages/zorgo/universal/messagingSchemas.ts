import { z } from "zod";

// ================================================================
// Messaging / Personal Marketer Schemas
// ================================================================

// ----------------------------------------------------------------
// Enums
// ----------------------------------------------------------------

export const MarketingChannelSchema = z.enum(["sms", "email"]);

export const MarketingConsentStatusSchema = z.enum([
	"subscribed",
	"unsubscribed",
]);

export const MarketingConsentSchema = z
	.object({
		id: z.uuid().optional(),
		franchise_id: z.number().int(),
		customer_id: z.number().int(),
		channel: MarketingChannelSchema,
		status: MarketingConsentStatusSchema,
		consent_source: z.string().min(1),
		consented_at: z.string().nullable().optional(),
		revoked_at: z.string().nullable().optional(),
		created_at: z.string().optional(),
		updated_at: z.string().optional(),
		metadata: z.record(z.string(), z.unknown()).optional(),
	})
	.strict();

// ----------------------------------------------------------------
// personal_marketer_runs
// ----------------------------------------------------------------

export const MarketerRunSourceSchema = z.enum(["agent", "manual"]);
export type MarketerRunSource = z.infer<typeof MarketerRunSourceSchema>;

export const MarketerRunStatusSchema = z.enum([
	"created",
	"queued",
	"fanout_running",
	"fanout_completed",
	"completed",
	"failed",
	"cancelled",
]);
export type MarketerRunStatus = z.infer<typeof MarketerRunStatusSchema>;

export const PersonalMarketerRunSchema = z
	.object({
		id: z.uuid().optional(),
		franchise_id: z.number().int(),
		source: MarketerRunSourceSchema,
		status: MarketerRunStatusSchema,
		requested_strategy_id: z.string().nullable().optional(),
		requested_override: z
			.record(z.string(), z.unknown())
			.nullable()
			.optional(),
		promotion_id: z.number().int().nullable().optional(),
		dry_run: z.boolean(),
		requested_by_user_id: z.string().nullable().optional(),
		summary: z.record(z.string(), z.unknown()).nullable().optional(),
		metadata: z.record(z.string(), z.unknown()).nullable().optional(),
		created_at: z.string().optional(),
		updated_at: z.string().optional(),
	})
	.strict();
export type PersonalMarketerRun = z.infer<typeof PersonalMarketerRunSchema>;

/**
 * Payload for the /marketing/create-run endpoint and its internal caller.
 *
 * Every optional field has a `.default()` so callers (including HTTP routes
 * and internal triggers) don't have to pass `null` explicitly. HTTP routes
 * layer the franchise default + permission check on top after parse.
 */
export const CreateMarketerRunBodySchema = z
	.object({
		franchiseId: z.number().int().optional(),
		source: MarketerRunSourceSchema.default("manual"),
		strategyId: z.string().min(1).nullable().default(null),
		override: z.record(z.string(), z.unknown()).nullable().default(null),
		promotionId: z.number().int().nullable().default(null),
		dryRun: z.boolean().default(true),
	})
	.strict();
/**
 * Input shape callers can pass to `CreateMarketerRunBodySchema.parse()` —
 * all defaultable fields are optional here so callers don't have to
 * spell them out.
 */
export type CreateMarketerRunRequest = z.input<
	typeof CreateMarketerRunBodySchema
>;
/** Output shape after Zod has applied all defaults. Use inside the messaging layer. */
export type CreateMarketerRunRequestParsed = z.output<
	typeof CreateMarketerRunBodySchema
>;

// ----------------------------------------------------------------
// outbound_messages
// ----------------------------------------------------------------

export const OutboundMessageChannelSchema = z.enum(["sms", "email"]);
export type OutboundMessageChannel = z.infer<
	typeof OutboundMessageChannelSchema
>;

export const OutboundMessageStatusSchema = z.enum([
	"created",
	"scheduled",
	"dry_run",
	"sent",
	"skipped_opted_out",
	"skipped_cooldown",
	"failed",
	"cancelled",
]);
export type OutboundMessageStatus = z.infer<
	typeof OutboundMessageStatusSchema
>;

export const OutboundMessageSchema = z
	.object({
		id: z.string().uuid().optional(),
		run_id: z.string().uuid(),
		franchise_id: z.number().int(),
		customer_id: z.number().int(),
		channel: OutboundMessageChannelSchema,
		status: OutboundMessageStatusSchema,
		strategy_id: z.string(),
		strategy_variant_id: z.string().nullable().optional(),
		used_fallback: z.boolean().nullable().optional(),
		ai_refinement: z
			.object({
				model: z.string(),
				promptVersion: z.string(),
			})
			.nullable()
			.optional(),
		scheduled_for: z.string().nullable().optional(),
		sent_at: z.string().nullable().optional(),
		recipient_address: z.string().nullable().optional(),
		provider_message_id: z.string().nullable().optional(),
		shortened_url_id: z.string().uuid().nullable().optional(),
		rendered_text: z.string().nullable().optional(),
		rendered_subject: z.string().nullable().optional(),
		recommendation_metadata: z
			.record(z.string(), z.unknown())
			.nullable()
			.optional(),
		error_message: z.string().nullable().optional(),
		metadata: z.record(z.string(), z.unknown()).nullable().optional(),
		created_at: z.string().optional(),
		updated_at: z.string().optional(),
	})
	.strict();
export type OutboundMessage = z.infer<typeof OutboundMessageSchema>;

export const ShortenedUrlMetadataSchema = z
	.object({
		createdBy: z.enum(["sms_worker", "manual", "other"]).default("sms_worker"),
		dryRun: z.boolean().default(true),
		runId: z.string().uuid().optional(),
		outboundMessageId: z.string().uuid().optional(),
	})
	.strict()
	.default({ createdBy: "sms_worker", dryRun: true });

export type ShortenedUrlMetadata = z.infer<typeof ShortenedUrlMetadataSchema>;

export const ShortenedUrlSchema = z
	.object({
		id: z.string().uuid().optional(),
		slug: z.string().min(6).max(32),
		run_id: z.string().uuid().nullable().optional(),
		outbound_message_id: z.string().uuid().nullable().optional(),
		order_id: z.number().int().nullable().optional(),
		cart_data: z.object({}).passthrough().nullable().optional(),
		promotion_id: z.number().int().nullable().optional(),
		expires_at: z.string(),
		created_at: z.string().optional(),
		is_active: z.boolean().nullable().optional(),
		metadata: z.record(z.string(), z.unknown()).nullable().optional(),
	})
	.strict();

export type ShortenedUrl = z.infer<typeof ShortenedUrlSchema>;
