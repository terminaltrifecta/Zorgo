export const CADENCE_COOLDOWN_DAYS = 21;
export const SMS_CHAR_LIMIT = 160;

/**
 * The allowed window for sending SMS messages (HH:mm format).
 * Messages will only be sent between these hours in the franchise timezone.
 */
export const SEND_WINDOW_DEFAULT = {
	start: "09:00",
	end: "20:00",
} as const;

export const SHORT_URL_TTL_DAYS = 14;

/** Appended to the first SMS a franchise sends to a customer for TCPA compliance. */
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

export const QUEUE_BIG_BLASTS = "big-blasts";
export const QUEUE_INDIVIDUAL_SMS = "individual-sms";
export const QUEUE_PERSONAL_MARKETER = "personal-marketer-daily";
export const QUEUE_IMAGE_PROCESSING = "image-processing";

/**
 * pg-boss recommends explicit schema for isolation in shared DBs.
 * We default to `pgboss` to match upstream defaults.
 */
export const PGBOSS_SCHEMA = "pgboss";
