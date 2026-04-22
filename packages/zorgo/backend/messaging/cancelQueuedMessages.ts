import { PGBOSS_SCHEMA } from "./config";
import { getBoss } from "./boss";
import { MessagingQueues } from "./messagingQueues";
import { getBackendPostgresPool } from "../postgresPool";

/**
 * pg-boss does not support cancellation by arbitrary "externalId" out of the box.
 * Query pgboss.job then call boss.cancel with explicit job IDs.
 */
export async function cancelQueuedMessages(customerId: number): Promise<number> {
	const pool = getBackendPostgresPool();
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
		[MessagingQueues.INDIVIDUAL_SMS, customerId],
	);
	const ids = res.rows.map((r) => r.id).filter(Boolean);
	if (!ids.length) return 0;
	await (await getBoss()).cancel(MessagingQueues.INDIVIDUAL_SMS, ids);
	return ids.length;
}
