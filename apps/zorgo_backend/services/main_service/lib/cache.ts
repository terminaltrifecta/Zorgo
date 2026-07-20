import { redis } from "./clients";

export async function cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
	const hit = await redis.get(key);
	if (hit !== null) return hit as T;
	const value = await fn();
	await redis.setex(key, ttlSeconds, value as object);
	return value;
}
