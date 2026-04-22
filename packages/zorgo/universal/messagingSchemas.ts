import { z } from "zod";
import { OrderSchema } from "./schemas";

// ================================================================
// Messaging / Personal Marketer Schemas
// ================================================================

// ----------------------------------------------------------------
// Enums
// ----------------------------------------------------------------

export const TargetGroupSchema = z.enum([
	"Regulars",
	"BigBuyers",
	"OneHitWonders",
	"All"
]);

export type TargetGroup = z.infer<typeof TargetGroupSchema>;

export const MessageBlastTypeSchema = z.enum(["manual", "auto"]);
export type MessageBlastType = z.infer<typeof MessageBlastTypeSchema>;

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

export const MessageBlastStatusSchema = z.enum([
	"created",
	"queued",
	"fanout_running",
	"fanout_completed",
	"completed",
	"failed",
	"cancelled",
]);
export type MessageBlastStatus = z.infer<typeof MessageBlastStatusSchema>;

export const SentMessageStatusSchema = z.enum([
	"created",
	"dry_run",
	"skipped_opted_out",
	"skipped_cooldown",
	"simulated_sent",
	"failed",
	"cancelled",
]);
export type SentMessageStatus = z.infer<typeof SentMessageStatusSchema>;

// ----------------------------------------------------------------
// message_blasts
// ----------------------------------------------------------------

export const MessageBlastSchema = z
	.object({
		id: z.string().uuid().optional(),
		franchise_id: z.number().int(),
		type: MessageBlastTypeSchema,
		status: MessageBlastStatusSchema,
		target_group: TargetGroupSchema,
		promotion_id: z.number().int().nullable().optional(),
		metadata: z.record(z.string(), z.unknown()).nullable().optional(),
		created_at: z.string().optional(),
	})
	.strict();

export type MessageBlast = z.infer<typeof MessageBlastSchema>;

// ----------------------------------------------------------------
// shortened_urls
// ----------------------------------------------------------------

export const ShortUrlDestinationSchema = z.discriminatedUnion("kind", [
	z
		.object({
			kind: z.literal("cart"),
			cartData: OrderSchema.nullable().optional(),
		})
		.strict(),
	z
		.object({
			kind: z.literal("order"),
			orderId: z.number().int(),
		})
		.strict(),
	z
		.object({
			kind: z.literal("generic"),
			franchiseId: z.number().int(),
			promotionId: z.number().int().optional(),
		})
		.strict(),
]);
export type ShortUrlDestination = z.infer<typeof ShortUrlDestinationSchema>;

export const ShortenedUrlMetadataSchema = z
	.object({
		destination: ShortUrlDestinationSchema.optional(),
		createdBy: z.enum(["sms_worker", "manual", "other"]).default("sms_worker"),
		dryRun: z.boolean().default(true),
	})
	.strict()
	.default({ createdBy: "sms_worker", dryRun: true });

export type ShortenedUrlMetadata = z.infer<typeof ShortenedUrlMetadataSchema>;

export const ShortenedUrlSchema = z
	.object({
		id: z.string().uuid().optional(),
		slug: z.string().min(6).max(32),
		blast_id: z.string().uuid(),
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

// ----------------------------------------------------------------
// sent_messages_log
// ----------------------------------------------------------------

export const SentMessageLogSchema = z
	.object({
		id: z.uuid().optional(),
		created_at: z.string().optional(),
		customer_id: z.number().int(),
		franchise_id: z.number().int(),
		shortened_url_id: z.uuid().nullable().optional(),
		status: SentMessageStatusSchema,
		provider_message_id: z.string().nullable().optional(),
		sent_at: z.string(),
		blast_id: z.string().uuid().nullable().optional(),
		message: z.string().nullable(),
		phone_number: z.string().nullable().optional(),
	})
	.strict();

export type SentMessageLog = z.infer<typeof SentMessageLogSchema>;
