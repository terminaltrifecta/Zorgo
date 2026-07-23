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
	componentPreparationRecordSchema,
	componentPreparationRequestSchema,
	supplierReceiptItemSchema,
	supplierReceiptRecordSchema,
	supplierReceiptRequestSchema,
	inventoryObservationRecordSchema,
	inventoryObservationRequestSchema,
	recordComponentPreparations,
	recordSupplierReceipts,
	recordInventoryObservations,
	InventoryManagementInputError,
	type ComponentPreparationRecord,
	type ComponentPreparationRequest,
	type ComponentPreparationResult,
	type SupplierReceiptItem,
	type SupplierReceiptRecord,
	type SupplierReceiptRequest,
	type SupplierReceiptItemResult,
	type SupplierReceiptResult,
	type InventoryObservationRecord,
	type InventoryObservationRequest,
	type InventoryObservationResult,
	type InventoryManagementDependencies,
} from "./inventory_management";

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

export { FranchiseCateringRequestEmail, type FranchiseCateringRequestProps } from "./emails/franchise-catering-request";
export { CustomerCateringRequestEmail, type CustomerCateringRequestProps } from "./emails/customer-catering-request";
export { CustomerCateringConfirmedEmail, type CustomerCateringConfirmedProps } from "./emails/customer-catering-confirmed";
export { CateringBriefEmail, type CateringBriefEmailProps } from "./emails/catering-brief";
export { generateCateringOrderPdf } from "./cateringPdf";
export { sendCateringOrderEmails, sendCateringConfirmedEmail } from "./backendCateringUtils";
