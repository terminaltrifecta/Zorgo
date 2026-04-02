import { getBoss, startBoss, stopBoss } from "@zorgo/backend";
import { PGBOSS_SCHEMA } from "../config";
import { Queues } from "../queues";
import { getMessagingPool } from "./postgres";

export { getBoss, startBoss, stopBoss };

/**
 * pg-boss does not support cancellation by arbitrary "externalId" out of the box.
 * To meet the intent (cancel all pending messages for a customer), we query the
 * pgboss tables directly and then call `boss.cancel` with explicit job IDs.
 */
export async function cancelQueuedMessages(
	customerId: number,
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
		[Queues.INDIVIDUAL_SMS, customerId],
	);
	const ids = res.rows.map((r) => r.id).filter(Boolean);
	if (!ids.length) return 0;
	await (await getBoss()).cancel(Queues.INDIVIDUAL_SMS, ids);
	return ids.length;
}
