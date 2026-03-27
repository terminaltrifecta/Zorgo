import type { PgBoss } from "pg-boss";

const PGBOSS_SCHEMA = "zorgo_agent";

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
		boss = new Boss({
			connectionString: process.env.DATABASE_URL,
			schema: PGBOSS_SCHEMA,
		});
		boss.on("error", (err: Error) => {
			console.error("[AGENT:PGBOSS] Error:", err);
		});
		boss.on("warning", (warning) => {
			console.warn("[AGENT:PGBOSS] Warning:", warning.message, warning.data);
		});
	}
	return boss;
}

export async function startBoss(): Promise<void> {
	const b = await getBoss();
	await b.start();
	console.log(`[AGENT:PGBOSS] Started (schema: ${PGBOSS_SCHEMA})`);
}

export async function stopBoss(): Promise<void> {
	if (!boss) return;
	await boss.stop({ graceful: true, timeout: 30_000 });
}
