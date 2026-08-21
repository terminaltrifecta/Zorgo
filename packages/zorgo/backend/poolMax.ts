const DEFAULT_POOL_MAX = 3;

/**
 * Supabase's session-mode pooler caps total clients at pool_size (15); every backend
 * service opens both a pg pool and a pg-boss pool against it, so defaults oversubscribe it.
 */
export function poolMax(raw: string | undefined): number {
	const parsed = Number(raw);
	if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_POOL_MAX;
	return parsed;
}
