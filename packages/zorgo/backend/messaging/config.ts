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
// Target Group Thresholds
// ----------------------------------------------------------------

/** Minimum orders in the lookback window to qualify as a "Regular" */
export const REGULARS_MIN_ORDERS = 2;

/** How many months to look back for Regular qualification */
export const REGULARS_LOOKBACK_MONTHS = 6;

/** Minimum average order value (in cents) to qualify as a "Big Buyer" */
export const BIG_BUYERS_MIN_AOV_CENTS = 4000;

// ----------------------------------------------------------------
// Job Queue Settings
// ----------------------------------------------------------------

/** Singleton duration for individual SMS jobs (prevents duplicates) */
export const JOB_SINGLETON_SECONDS = 60 * 60 * 24 * 7; // 1 week

export const BOSS_BATCH_SIZE = 250;

/**
 * Default pg-boss schema for all app background jobs (SMS, images, agent triggers, etc.).
 */
export const PGBOSS_SCHEMA = "pgboss";
