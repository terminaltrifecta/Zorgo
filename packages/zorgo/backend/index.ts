export { createBackendSupabase } from "./supabase";
export { trackServerInteraction } from "./telemetry";

export {
	CADENCE_COOLDOWN_DAYS,
	SMS_CHAR_LIMIT,
	SEND_WINDOW_DEFAULT,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	JOB_SINGLETON_SECONDS,
	BOSS_BATCH_SIZE,
	PGBOSS_SCHEMA,
	MessagingQueues,
	ALL_MESSAGING_QUEUES,
	type MessagingQueueName,
	getBoss,
	startBoss,
	stopBoss,
	cancelQueuedMessages,
	createPersonalMarketerRun,
	type CreateMarketerRunDeps,
	type CreateMarketerRunResult,
	type PersonalMarketerRunJob,
	type OutboundSmsJob,
	CreateMarketerRunBodySchema,
	type CreateMarketerRunRequest,
	type PersonalMarketerRun,
	type OutboundMessage,
	type OutboundMessageChannel,
	type OutboundMessageStatus,
} from "./messaging";
export { getBackendPostgresPool } from "./postgresPool";

export {
	runHealthChecks,
	checkEnvVars,
	type HealthCheckDef,
	type HealthCheckResponse,
} from "./healthCheck";

export { getRecommendations, processRecommendations } from "./recommendation";
export { resolveRecommendationIdentity } from "./recommendationIdentity";

export {
	estimateUnitGrams,
	estimateUnitOptions,
	estimateServingsPerItem,
	type UnitEstimate,
	type ServingsEstimate,
} from "./inventory/unitEstimator";

export {
	EmailLayout,
	EmailProse,
	EmailSection,
	EmailRow,
	EmailHighlightRow,
	EmailInvoiceRow,
	EmailComponentBreakdown,
	EmailSectionHeader,
	EmailCta,
} from "./emails/components";
export {
	FranchiseCateringRequestEmail,
	EMAIL_NAME as FRANCHISE_CATERING_REQUEST_EMAIL_NAME,
	type FranchiseCateringRequestProps,
} from "./emails/franchise-catering-request";
export {
	CustomerCateringRequestEmail,
	EMAIL_NAME as CUSTOMER_CATERING_REQUEST_EMAIL_NAME,
	type CustomerCateringRequestProps,
} from "./emails/customer-catering-request";
export {
	CustomerCateringConfirmedEmail,
	EMAIL_NAME as CUSTOMER_CATERING_CONFIRMED_EMAIL_NAME,
	type CustomerCateringConfirmedProps,
} from "./emails/customer-catering-confirmed";
export {
	StaffCateringConfirmedEmail,
	EMAIL_NAME as STAFF_CATERING_CONFIRMED_EMAIL_NAME,
	type StaffCateringConfirmedProps,
} from "./emails/staff-catering-confirmed";
export { CateringBriefEmail, type CateringBriefEmailProps } from "./emails/catering-brief";
export {
	OrderConfirmationEmail,
	EMAIL_NAME as ORDER_CONFIRMATION_EMAIL_NAME,
	type OrderConfirmationEmailProps,
} from "./emails/order-confirmation";
export {
	OrderRescheduledEmail,
	EMAIL_NAME as ORDER_RESCHEDULED_EMAIL_NAME,
	type OrderRescheduledProps,
} from "./emails/order-rescheduled";
export { emailSubject, customerDisplayName } from "./emails/subjects";
export {
	generateOrderPdf,
	buildOrderPdfDocument,
	ORDER_PDF_BRIEF,
	ORDER_PDF_RECEIPT,
	type OrderPdfSections,
	type GenerateOrderPdfOptions,
} from "./cateringPdf";

export {
	subscribersForLocation,
	subscribersForCategory,
	sendNotificationEmail,
	sendNotificationSms,
	redirectEmailRecipients,
	smsAllowed,
	devNotificationEmail,
	escapeHtml,
	emailFrom,
	type Recipient,
	type NotificationChannel,
	type NotificationResult,
} from "./notifications";

export { fetchFranchiseBranding, type FranchiseWithBranding } from "./branding";

export * from "./sales";