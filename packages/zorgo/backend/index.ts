export { createBackendSupabase } from "./supabase";
export { trackServerInteraction } from "./telemetry";

export {
	CADENCE_COOLDOWN_DAYS,
	SMS_CHAR_LIMIT,
	SEND_WINDOW_DEFAULT,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	REGULARS_MIN_ORDERS,
	REGULARS_LOOKBACK_MONTHS,
	BIG_BUYERS_MIN_AOV_CENTS,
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
	CreateBlastBodySchema,
	type CreateBlastRequest,
	type MessageBlastJob,
	type IndividualMessageBlast,
	createMessageBlastJob,
	type MessageBlastJobDeps,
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
