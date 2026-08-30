import { redis } from "./clients";

/**
 * Read-through cache that fails open.
 *
 * An unreachable Redis — nothing on 6379 on a dev box, a blip in prod —
 * degrades to a slower request instead of a 500. Every /franchise-info route
 * runs through here, so a hard failure took the whole prebuild pipeline down
 * with it; a cache that breaks the route when it is missing is not a cache.
 *
 * Logged rather than swallowed, so a real outage still shows up in the logs
 * instead of quietly costing every request a full fetch.
 */
export async function cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
	try {
		const hit = await redis.get<T>(key);
		if (hit !== null) return hit;
	} catch (err) {
		console.error(`cache read failed for ${key}:`, err);
		return fn();
	}

	const value = await fn();
	try {
		await redis.setex(key, ttlSeconds, value);
	} catch (err) {
		console.error(`cache write failed for ${key}:`, err);
	}
	return value;
}
