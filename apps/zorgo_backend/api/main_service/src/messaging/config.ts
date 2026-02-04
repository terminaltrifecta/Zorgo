export const CADENCE_COOLDOWN_DAYS = 21;
export const SMS_CHAR_LIMIT = 160;

export const QUIET_HOURS_DEFAULT = {
	start: "09:00",
	end: "20:00",
} as const;

export const SHORT_URL_TTL_DAYS = 14;

/**
 * Base URL for rendered links. Keep this configurable so dev/prod can differ.
 * Example: https://zorgotech.com/s
 */
export const SHORT_URL_BASE =
	process.env.SMS_SHORT_URL_BASE?.replace(/\/$/, "") ??
	"https://zorgotech.com/s";

export const BOSS_BATCH_SIZE = 250;

export const QUEUE_BIG_BLASTS = "big-blasts";
export const QUEUE_INDIVIDUAL_SMS = "individual-sms";

/**
 * pg-boss recommends explicit schema for isolation in shared DBs.
 * We default to `pgboss` to match upstream defaults.
 */
export const PGBOSS_SCHEMA = "pgboss";
