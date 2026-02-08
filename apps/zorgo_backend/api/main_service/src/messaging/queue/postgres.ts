import { Pool } from "pg";

let pool: Pool | null = null;

/**
 * Returns a shared Postgres connection pool for messaging queue operations.
 * Uses DATABASE_URL environment variable for the connection string.
 */
export function getMessagingPool(): Pool {
	if (pool) return pool;

	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		throw new Error("DATABASE_URL environment variable is not set");
	}

	pool = new Pool({ connectionString });
	pool.on("error", (err) => {
		console.error("[MESSAGING][PG] Unexpected error on idle client", err);
	});

	return pool;
}
