import type { PgBoss } from "pg-boss";
import { PGBOSS_SCHEMA } from "./config";
import { ALL_MESSAGING_QUEUES } from "./messagingQueues";
import { poolMax } from "../poolMax";

let boss: PgBoss | null = null;
let PgBossClass: typeof import("pg-boss").PgBoss;

async function loadPgBoss() {
	if (!PgBossClass) {
		const mod = await import("pg-boss");
		PgBossClass = mod.PgBoss;
	}
	return PgBossClass;
}

/**
 * Shared pg-boss client for the app (`pgboss` schema). Used by main_service workers,
 * agent_service schedules/triggers, and any enqueue path (e.g. message blasts).
 */
export async function getBoss(): Promise<PgBoss> {
	if (!boss) {
		const Boss = await loadPgBoss();
		boss = new Boss({
			connectionString: process.env.DATABASE_URL,
			schema: PGBOSS_SCHEMA,
			max: poolMax(process.env.PGBOSS_POOL_MAX),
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
	for (const queue of ALL_MESSAGING_QUEUES) {
		await b.createQueue(queue);
		console.log(`[PGBOSS] Queue created: ${queue}`);
	}
}

export async function stopBoss(): Promise<void> {
	if (!boss) return;
	await boss.stop({ graceful: true, timeout: 30_000 });
}
