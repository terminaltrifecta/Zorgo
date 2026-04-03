import { Pool } from "pg";

let pool: Pool | null = null;

/**
 * Shared Postgres pool for server-side queries against DATABASE_URL (e.g. pg-boss job table).
 */
export function getBackendPostgresPool(): Pool {
	if (pool) return pool;

	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		throw new Error("DATABASE_URL environment variable is not set");
	}

	pool = new Pool({ connectionString });
	pool.on("error", (err) => {
		console.error("[PGBOSS][PG] Unexpected error on idle client", err);
	});

	return pool;
}
