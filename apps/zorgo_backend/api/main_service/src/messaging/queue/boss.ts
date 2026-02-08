import { PgBoss } from "pg-boss";
import {
	PGBOSS_SCHEMA,
	QUEUE_BIG_BLASTS,
	QUEUE_INDIVIDUAL_SMS,
	QUEUE_PERSONAL_MARKETER,
} from "../config";
import { getMessagingPool } from "./postgres";

let boss: PgBoss | null = null;

export function getBoss(): PgBoss {
	if (!boss) {
		const pool = getMessagingPool();

		boss = new PgBoss({
			connectionString: process.env.DATABASE_URL,
			schema: PGBOSS_SCHEMA,
		});

		// Required: attach error handlers to prevent process crashes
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
	const b = getBoss();
	await b.start();

	// pg-boss v10+ requires explicit queue creation before workers can subscribe
	const queues = [QUEUE_BIG_BLASTS, QUEUE_INDIVIDUAL_SMS, QUEUE_PERSONAL_MARKETER];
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

	await getBoss().cancel(QUEUE_INDIVIDUAL_SMS, ids);
	return ids.length;
}
