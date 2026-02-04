import { Pool } from "pg";

let pool: Pool | null = null;

/**
 * Mirrors the existing metrics route connection approach, but centralizes it
 * so queue code + cancellation helpers can share it.
 */
export function getMessagingPool(): Pool {
	if (pool) return pool;

	if (!process.env.POSTGRES_PASSWORD || process.env.POSTGRES_PASSWORD === "") {
		throw new Error("POSTGRES_PASSWORD is not set");
	}

	const connectionString =
		"postgresql://postgres.dhnpoxorllfdobwftkyb:" +
		process.env.POSTGRES_PASSWORD +
		"@aws-0-us-east-1.pooler.supabase.com:6543/postgres";

	pool = new Pool({ connectionString });
	pool.on("error", (err) => {
		console.error("[MESSAGING][PG] Unexpected error on idle client", err);
	});

	return pool;
}
