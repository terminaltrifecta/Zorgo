import { Pool } from "pg";

let _pool: Pool | null = null;

/**
 * Returns the process-wide pg Pool, creating it on first call.
 * Connection string targets Supabase's transaction pooler (port 6543).
 */
export function getPool(): Pool {
	if (_pool) return _pool;

	const password = process.env.POSTGRES_PASSWORD;
	if (!password) throw new Error("POSTGRES_PASSWORD is not set");

	_pool = new Pool({
		connectionString:
			"postgresql://postgres.dhnpoxorllfdobwftkyb:" +
			password +
			"@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
	});

	_pool.on("error", (err) => {
		console.error("[db] Unexpected pool error:", err);
	});

	return _pool;
}
