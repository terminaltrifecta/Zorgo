export const CADENCE_COOLDOWN_DAYS = 21;
export const SMS_CHAR_LIMIT = 160;

/**
 * The allowed window for sending SMS messages (HH:mm format).
 * Messages will only be sent between these hours in the franchise timezone.
 */
export const SEND_WINDOW_DEFAULT = {
	start: "09:00",
	end: "22:00",
} as const;

export const SHORT_URL_TTL_DAYS = 14;

/** Appended to marketing SMS for opt-out compliance. */
export const OPT_OUT_FOOTER = "\nReply STOP to opt out";

// ----------------------------------------------------------------
// Job Queue Settings
// ----------------------------------------------------------------

/** Singleton duration for individual SMS jobs (prevents duplicates) */
export const JOB_SINGLETON_SECONDS = 60 * 60 * 24 * 7; // 1 week

export const BOSS_BATCH_SIZE = 250;

/**
 * pg-boss schema for all app background jobs (SMS, images, agent triggers, etc.).
 *
 * Overridable because producer and consumer find each other by schema alone: a dev box
 * pointed at the shared DATABASE_URL is a competing consumer on the deployed queue, and
 * `boss.work` hands each job to exactly one worker — so local runs silently steal
 * production jobs (and answer them with whatever code is checked out). Set
 * PGBOSS_SCHEMA to give an environment its own queue; scripts/dev-backend.sh does.
 */
export const PGBOSS_SCHEMA = resolvePgBossSchema(process.env.PGBOSS_SCHEMA);

/** Interpolated into raw SQL by cancelQueuedMessages, so it may only ever be an identifier. */
function resolvePgBossSchema(raw: string | undefined): string {
	const schema = raw?.trim();
	if (!schema) return "pgboss";
	if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) {
		throw new Error(`PGBOSS_SCHEMA must be a plain SQL identifier, got "${schema}"`);
	}
	return schema;
}