import {
	PGBOSS_SCHEMA,
	QUEUE_BIG_BLASTS,
	QUEUE_INDIVIDUAL_SMS,
	QUEUE_PERSONAL_MARKETER,
} from "../config";
import { QUEUE_SERVING_SIZE_INIT, SCHEDULE_USAGE_VECTOR } from "../../inventory/config";
import { getMessagingPool } from "./postgres";
import type { PgBoss } from "pg-boss";

let boss: PgBoss | null = null;
let PgBossClass: typeof import("pg-boss").PgBoss;

async function loadPgBoss() {
	if (!PgBossClass) {
		const mod = await import("pg-boss");
		PgBossClass = mod.PgBoss;
	}
	return PgBossClass;
}

export async function getBoss(): Promise<PgBoss> {
	if (!boss) {
		const Boss = await loadPgBoss();
		// Strip sslmode from connection string — pg parses it and overrides
		// the ssl config object. We handle SSL ourselves below.
		const connStr = (process.env.DATABASE_URL || "").replace(/[?&]sslmode=[^&]*/g, "");
		boss = new Boss({
			connectionString: connStr,
			schema: PGBOSS_SCHEMA,
			ssl: { rejectUnauthorized: false },
		});
		boss.on("error", (err: Error) => {
			console.error("[PGBOSS] Error:", err);
		});
		boss.on("warning", (warning) => {
			console.warn("[PGBOSS] Warning:", warning.message, warning.data);
		});
	}
	return boss;
}

export async function startBoss(): Promise<void> {
	const b = await getBoss();
	await b.start();
	// pg-boss v10+ requires explicit queue creation before workers can subscribe
	const queues = [QUEUE_BIG_BLASTS, QUEUE_INDIVIDUAL_SMS, QUEUE_PERSONAL_MARKETER, QUEUE_SERVING_SIZE_INIT, SCHEDULE_USAGE_VECTOR];
	for (const queue of queues) {
		await b.createQueue(queue);
		console.log(`[PGBOSS] Queue created: ${queue}`);
	}
}

export async function stopBoss(): Promise<void> {
	if (!boss) return;
	await boss.stop({ graceful: true, timeout: 30_000 });
}

/**
 * pg-boss does not support cancellation by arbitrary "externalId" out of the box.
 * To meet the intent (cancel all pending messages for a customer), we query the
 * pgboss tables directly and then call `boss.cancel` with explicit job IDs.
 */
export async function cancelQueuedMessages(
	customerId: number
): Promise<number> {
	const pool = getMessagingPool();
	const res = await pool.query<{
		id: string;
	}>(
		`
        select id
        from ${PGBOSS_SCHEMA}.job
        where name = $1
          and state in ('created', 'retry')
          and (data->>'customerId')::int = $2
        `,
		[QUEUE_INDIVIDUAL_SMS, customerId],
	);
	const ids = res.rows.map((r) => r.id).filter(Boolean);
	if (!ids.length) return 0;
	await (await getBoss()).cancel(QUEUE_INDIVIDUAL_SMS, ids);
	return ids.length;
}